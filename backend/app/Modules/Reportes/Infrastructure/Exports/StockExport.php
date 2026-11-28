<?php

namespace App\Modules\Reportes\Infrastructure\Exports;

use App\Shared\Infrastructure\HoraLocal;
use Carbon\CarbonImmutable;
use Maatwebsite\Excel\Concerns\Export;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;

/** Stock actual en Excel */
class StockExport implements Export, WithMultipleSheets
{
    public function __construct(private array $datos) {}

    public function sheets(): array
    {
        $subtitulo = 'Existencias al '.HoraLocal::formato(CarbonImmutable::now('UTC'));

        return [new HojaReporte('Stock', 'Funeraria Cristo Rey · Stock actual', $subtitulo, [[
            'columnas' => [['Código', 'texto'], ['Producto', 'texto'], ['Tipo', 'texto'], ['Proveedor', 'texto'], ['Stock', 'entero'], ['Mínimo', 'entero'], ['Estado', 'texto']],
            'filas' => array_map(
                fn (array $p) => [$p['codigo'], $p['nombre'], $p['tipo'], $p['proveedor'], $p['stock'], $p['minimo'], $p['estado']],
                $this->datos['productos'],
            ),
            'totales' => [4],
        ]])];
    }
}
