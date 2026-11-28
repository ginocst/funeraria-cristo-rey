<?php

namespace App\Modules\Reportes\Infrastructure\Exports;

use App\Modules\Reportes\Application\Formato;
use App\Shared\Infrastructure\HoraLocal;
use Carbon\CarbonImmutable;
use Maatwebsite\Excel\Concerns\Export;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;
use PhpOffice\PhpSpreadsheet\Shared\Date;

/** Gastos del mes en Excel */
class GastosExport implements Export, WithMultipleSheets
{
    public function __construct(private array $datos) {}

    public function sheets(): array
    {
        $subtitulo = Formato::mesLargo($this->datos['mes']).' · Generado el '.HoraLocal::formato(CarbonImmutable::now('UTC'));
        $fecha = fn (string $f) => Date::PHPToExcel(CarbonImmutable::parse($f));

        return [new HojaReporte('Gastos', 'Funeraria Cristo Rey · Gastos del mes', $subtitulo, [
            [
                'titulo' => 'Resumen por categoría',
                'columnas' => [['Categoría', 'texto'], ['Registros', 'entero'], ['Monto', 'moneda']],
                'filas' => array_map(fn (array $r) => [$r['nombre'], $r['cantidad'], $r['monto']], $this->datos['por_categoria']),
                'totales' => [1, 2],
            ],
            [
                'titulo' => 'Detalle de gastos',
                'columnas' => [['Fecha', 'fecha'], ['Categoría', 'texto'], ['Descripción', 'texto'], ['Proveedor', 'texto'], ['Sucursal', 'texto'], ['Monto', 'moneda']],
                'filas' => collect($this->datos['gastos'])->map(fn ($g) => [
                    $fecha($g->fecha),
                    $g->categoria,
                    $g->descripcion,
                    $g->proveedor,
                    $g->sucursal,
                    (int) $g->monto,
                ])->all(),
                'totales' => [5],
            ],
            [
                'titulo' => 'Compras de mercadería (incluidas en el detalle)',
                'columnas' => [
                    ['Fecha', 'fecha'],
                    ['Código', 'texto'],
                    ['Producto', 'texto'],
                    ['Unidades', 'entero'],
                    ['Costo por unidad', 'moneda'],
                    ['Total', 'moneda'],
                    ['Factura o guía', 'texto'],
                    ['Proveedor', 'texto'],
                    ['Recibió', 'texto'],
                ],
                'filas' => collect($this->datos['compras'])->map(fn ($c) => [
                    $fecha($c->fecha),
                    $c->codigo,
                    $c->producto ?? $c->descripcion,
                    $c->cantidad === null ? null : (int) $c->cantidad,
                    $c->costo_unitario === null ? null : (int) $c->costo_unitario,
                    (int) $c->monto,
                    $c->documento,
                    $c->proveedor,
                    $c->recibido_por,
                ])->all(),
                'totales' => [3, 5],
            ],
        ])];
    }
}
