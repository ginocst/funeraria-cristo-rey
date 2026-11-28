<?php

namespace App\Modules\Finanzas\Application;

use App\Modules\Finanzas\Http\Controllers\GastoController;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** Gastos de un mes para los exportables, con el detalle de las compras de mercadería */
class ResumenGastos
{
    public function mensual(string $mes): array
    {
        $desde = CarbonImmutable::parse("$mes-01");
        $delMes = fn () => DB::table('gastos as g')->leftJoin('proveedores as pr', 'pr.id', '=', 'g.proveedor_id')
            ->whereNull('g.deleted_at')->where('g.fecha', '>=', $desde->toDateString())->where('g.fecha', '<', $desde->addMonth()->toDateString())
            ->orderBy('g.fecha')->orderBy('g.id');

        $gastos = $delMes()->leftJoin('sucursales as su', 'su.id', '=', 'g.sucursal_id')
            ->get(['g.fecha', 'g.categoria', 'g.descripcion', 'pr.nombre as proveedor', 'su.nombre as sucursal', 'g.monto']);
        // Las compras son parte de los gastos anteriores: aquí se agrega qué entró y a qué costo.
        // Las anotadas a mano no tienen ingreso asociado y se muestran con su descripción
        $compras = $delMes()->leftJoin('compras_mercaderia as c', fn ($j) => $j->on('c.gasto_id', '=', 'g.id')->where('c.estado', 'validada'))
            ->leftJoin('movimientos_stock as m', 'm.id', '=', 'c.movimiento_id')
            ->leftJoin('productos as p', 'p.id', '=', 'm.producto_id')
            ->leftJoin('usuarios as u', 'u.id', '=', 'm.created_by')
            ->where(fn ($q) => $q->whereNotNull('c.id')->orWhere('g.categoria', GastoController::COMPRA_MERCADERIA))
            ->get(['g.fecha', 'g.descripcion', 'p.codigo', 'p.nombre as producto', 'm.cantidad', 'c.costo_unitario', 'g.monto', 'm.documento', 'pr.nombre as proveedor', 'u.nombre as recibido_por']);

        return [
            'mes' => $mes,
            'gastos' => $gastos,
            'por_categoria' => $gastos->groupBy('categoria')->sortKeys()
                ->map(fn ($g, string $categoria) => ['nombre' => $categoria, 'cantidad' => $g->count(), 'monto' => (int) $g->sum('monto')])
                ->values()->all(),
            'compras' => $compras,
            'totales' => ['cantidad' => $gastos->count(), 'monto' => (int) $gastos->sum('monto')],
        ];
    }
}
