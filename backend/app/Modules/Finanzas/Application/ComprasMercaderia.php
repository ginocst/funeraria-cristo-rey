<?php

namespace App\Modules\Finanzas\Application;

use App\Modules\Finanzas\Http\Controllers\GastoController;
use App\Modules\Finanzas\Infrastructure\Models\CompraMercaderia;
use App\Modules\Finanzas\Infrastructure\Models\Gasto;
use App\Modules\Identidad\Infrastructure\Models\Usuario;
use App\Modules\Inventario\Infrastructure\Models\MovimientoStock;
use App\Modules\Inventario\Infrastructure\Models\Producto;
use App\Shared\Contratos\IAuditoria;
use App\Shared\Contratos\IEventos;
use App\Shared\Contratos\IStock;
use App\Shared\Domain\ReglaNegocioException;
use App\Shared\Infrastructure\HoraLocal;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Compras de mercadería: quien recibe puede anotar el costo, y solo cuando el
 * administrador lo revisa (y lo corrige si hace falta) se registra el gasto.
 * Un error se deshace aquí, para que el gasto y el inventario no queden descuadrados
 */
class ComprasMercaderia
{
    /** El mismo tope que tiene un gasto ingresado a mano */
    private const MONTO_MAXIMO = 100_000_000;

    public function __construct(private IEventos $eventos, private IAuditoria $auditoria, private IStock $stock) {}

    /**
     * Deja constancia de un ingreso. Si lo hace quien valida los gastos y anota
     * el costo, se registra de inmediato; en otro caso queda pendiente
     */
    public function registrar(MovimientoStock $movimiento, Producto $producto, Usuario $usuario, ?int $costo, ?int $sucursalId): void
    {
        if ($costo !== null) {
            $this->monto($movimiento->cantidad, $costo);
        }
        $compra = CompraMercaderia::create(['movimiento_id' => $movimiento->id, 'costo_informado' => $costo, 'estado' => 'pendiente']);

        if ($costo !== null && $usuario->tienePermiso('gastos.gestionar')) {
            $this->validar($compra->id, $costo, $sucursalId ?? $usuario->sucursal_id, $usuario);

            return;
        }
        $this->eventos->publicar('compra.pendiente', [
            'usuario_id' => $usuario->id,
            'nombre' => $usuario->nombre,
            'cantidad' => $movimiento->cantidad,
            'producto' => $producto->nombre,
        ]);
    }

    /** Confirma el costo (el informado u otro corregido) y crea el gasto en la misma operación */
    public function validar(int $id, int $costo, int $sucursalId, Usuario $evaluador): CompraMercaderia
    {
        return DB::transaction(function () use ($id, $costo, $sucursalId, $evaluador) {
            $compra = $this->bloquear($id, 'pendiente');
            $movimiento = $compra->movimiento()->firstOrFail();
            $producto = Producto::withTrashed()->findOrFail($movimiento->producto_id);
            $monto = $this->monto($movimiento->cantidad, $costo);
            $documento = $movimiento->documento ? ", doc. {$movimiento->documento}" : '';

            $gasto = Gasto::create([
                'sucursal_id' => $sucursalId,
                'proveedor_id' => $movimiento->proveedor_id,
                'categoria' => GastoController::COMPRA_MERCADERIA,
                'descripcion' => mb_substr("Compra {$movimiento->cantidad} × {$producto->codigo} {$producto->nombre}$documento", 0, 250),
                'monto' => $monto,
                // El gasto es del día en que llegó la mercadería, aunque se valide después
                'fecha' => HoraLocal::aLocal(CarbonImmutable::parse($movimiento->created_at))->toDateString(),
            ]);
            $compra->update(['estado' => 'validada', 'costo_unitario' => $costo, 'gasto_id' => $gasto->id, 'resuelta_por' => $evaluador->id, 'resuelta_at' => now()]);
            $this->auditoria->registrar('validar_compra', 'compras_mercaderia', $id, ['costo_informado' => $compra->costo_informado], ['costo_unitario' => $costo, 'monto' => $monto, 'gasto_id' => $gasto->id]);

            return $compra;
        });
    }

    /** Ingresos que no son una compra (devolución, donación recibida, error): no generan gasto */
    public function descartar(int $id, string $motivo, Usuario $evaluador): CompraMercaderia
    {
        return DB::transaction(function () use ($id, $motivo, $evaluador) {
            $compra = $this->bloquear($id, 'pendiente');
            $compra->update(['estado' => 'descartada', 'motivo_descarte' => $motivo, 'resuelta_por' => $evaluador->id, 'resuelta_at' => now()]);
            $this->auditoria->registrar('descartar_compra', 'compras_mercaderia', $id, ['estado' => 'pendiente'], ['estado' => 'descartada'], $motivo);

            return $compra;
        });
    }

    /** El costo estaba mal: se quita el gasto y la compra vuelve a quedar por validar */
    public function reabrir(int $id, string $motivo): CompraMercaderia
    {
        return DB::transaction(function () use ($id, $motivo) {
            $compra = $this->bloquear($id, 'validada');
            $antes = ['estado' => 'validada', 'costo_unitario' => $compra->costo_unitario, 'gasto_id' => $compra->gasto_id];
            $this->eliminarGasto($compra, $motivo);
            // Se conserva el costo que tenía para mostrarlo al validar de nuevo
            $compra->update(['estado' => 'pendiente', 'gasto_id' => null, 'resuelta_por' => null, 'resuelta_at' => null]);
            $this->auditoria->registrar('reabrir_compra', 'compras_mercaderia', $id, $antes, ['estado' => 'pendiente'], $motivo);

            return $compra;
        });
    }

    /**
     * El ingreso estaba mal: salen las unidades (con un movimiento contrario, porque el
     * historial no se borra) y, si ya había gasto, se quita. Todo o nada
     */
    public function anularIngreso(int $id, string $motivo, Usuario $evaluador): CompraMercaderia
    {
        return DB::transaction(function () use ($id, $motivo, $evaluador) {
            $compra = $this->bloquear($id, 'pendiente', 'validada');
            $antes = ['estado' => $compra->estado, 'gasto_id' => $compra->gasto_id];
            $movimiento = $compra->movimiento()->firstOrFail();
            $this->stock->retirarIngreso($movimiento->producto_id, $movimiento->cantidad, "Anulación de ingreso: $motivo", $movimiento->proveedor_id, $movimiento->documento);
            $this->eliminarGasto($compra, $motivo);
            $compra->update(['estado' => 'descartada', 'motivo_descarte' => $motivo, 'resuelta_por' => $evaluador->id, 'resuelta_at' => now()]);
            $this->auditoria->registrar('anular_ingreso', 'compras_mercaderia', $id, $antes, ['estado' => 'descartada', 'unidades_retiradas' => $movimiento->cantidad], $motivo);

            return $compra;
        });
    }

    private function eliminarGasto(CompraMercaderia $compra, string $motivo): void
    {
        $gasto = $compra->estado === 'validada' ? Gasto::find($compra->gasto_id) : null;
        if ($gasto) {
            $gasto->delete();
            $this->auditoria->registrar('eliminar', 'gastos', $gasto->id, $gasto->toArray(), null, $motivo);
        }
    }

    /** Bloquea la fila para que dos personas no la resuelvan a la vez y se duplique el gasto */
    private function bloquear(int $id, string ...$estados): CompraMercaderia
    {
        $compra = CompraMercaderia::whereKey($id)->lockForUpdate()->firstOrFail();
        if (! in_array($compra->estado, $estados, true)) {
            throw ReglaNegocioException::conflicto('Esta compra ya fue resuelta.', 'resuelta');
        }

        return $compra;
    }

    private function monto(int $cantidad, int $costo): int
    {
        $monto = $cantidad * $costo;
        if ($monto > self::MONTO_MAXIMO) {
            throw new ReglaNegocioException('El total supera los $100.000.000. Revise el costo: se anota por unidad.', 'costo_unitario');
        }

        return $monto;
    }
}
