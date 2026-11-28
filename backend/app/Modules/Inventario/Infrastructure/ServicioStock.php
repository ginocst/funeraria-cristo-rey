<?php

namespace App\Modules\Inventario\Infrastructure;

use App\Modules\Inventario\Domain\Stock;
use App\Modules\Inventario\Infrastructure\Models\MovimientoStock;
use App\Modules\Inventario\Infrastructure\Models\Producto;
use App\Shared\Contratos\IEventos;
use App\Shared\Contratos\IStock;
use App\Shared\Domain\ReglaNegocioException;

/** IStock: reserva y reposición con bloqueo de fila (SELECT … FOR UPDATE) */
class ServicioStock implements IStock
{
    public function __construct(private IEventos $eventos) {}

    public function reservar(int $solicitudId, array $items): void
    {
        ksort($items); // orden fijo de bloqueo para evitar interbloqueos
        foreach ($items as $productoId => $cantidad) {
            $producto = Producto::whereKey($productoId)->lockForUpdate()->firstOrFail();
            $producto->stock = Stock::descontar($producto->stock, (int) $cantidad, $producto->nombre);
            $producto->save();
            MovimientoStock::create([
                'producto_id' => $producto->id,
                'solicitud_id' => $solicitudId,
                'tipo' => 'salida',
                'cantidad' => -$cantidad,
                'stock_resultante' => $producto->stock,
                'motivo' => 'Reserva por solicitud aceptada',
            ]);
            if (Stock::esCritico($producto->stock, $producto->umbral_minimo)) {
                $this->eventos->publicar('stock.critico', ['producto_id' => $producto->id, 'producto' => $producto->nombre, 'stock' => $producto->stock]);
            }
        }
    }

    public function verificarDisponible(array $items): void
    {
        foreach ($items as $productoId => $cantidad) {
            $producto = Producto::whereKey($productoId)->firstOrFail();
            Stock::descontar($producto->stock, (int) $cantidad, $producto->nombre); // solo valida
        }
    }

    public function retirarIngreso(int $productoId, int $cantidad, string $motivo, ?int $proveedorId, ?string $documento): void
    {
        $producto = Producto::withTrashed()->whereKey($productoId)->lockForUpdate()->firstOrFail();
        if ($producto->stock < $cantidad) {
            throw ReglaNegocioException::conflicto("No se puede anular el ingreso: de {$producto->nombre} quedan {$producto->stock} y entraron $cantidad. Parte ya salió del inventario.", 'sin_stock');
        }
        $producto->stock = Stock::descontar($producto->stock, $cantidad, $producto->nombre);
        $producto->save();
        MovimientoStock::create([
            'producto_id' => $producto->id,
            'proveedor_id' => $proveedorId,
            'tipo' => 'ajuste',
            'cantidad' => -$cantidad,
            'stock_resultante' => $producto->stock,
            'motivo' => mb_substr($motivo, 0, 250),
            'documento' => $documento,
        ]);
        if (Stock::esCritico($producto->stock, $producto->umbral_minimo)) {
            $this->eventos->publicar('stock.critico', ['producto_id' => $producto->id, 'producto' => $producto->nombre, 'stock' => $producto->stock]);
        }
    }

    public function liberar(int $solicitudId, array $items, string $motivo): void
    {
        ksort($items);
        foreach ($items as $productoId => $cantidad) {
            $producto = Producto::withTrashed()->whereKey($productoId)->lockForUpdate()->firstOrFail();
            $producto->stock = Stock::reponer($producto->stock, (int) $cantidad);
            $producto->save();
            MovimientoStock::create([
                'producto_id' => $producto->id,
                'solicitud_id' => $solicitudId,
                'tipo' => 'reposicion',
                'cantidad' => $cantidad,
                'stock_resultante' => $producto->stock,
                'motivo' => $motivo,
            ]);
        }
    }
}
