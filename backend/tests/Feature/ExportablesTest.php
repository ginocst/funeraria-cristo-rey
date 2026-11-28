<?php

use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\Feature\Escenario;

beforeEach(function () {
    $this->base = Escenario::base();
    $this->admin = $this->usuario('Administrador');
});

function filasExcel($prueba, string $ruta): array
{
    $respuesta = $prueba->get($ruta)->assertOk();

    return IOFactory::load($respuesta->baseResponse->getFile()->getPathname())->getActiveSheet()->toArray(null, true, false);
}

it('exporta los gastos del mes con las compras de mercadería sin sumarlas dos veces', function () {
    $hoy = now('America/Santiago')->toDateString();
    $mes = substr($hoy, 0, 7);
    $marcas = ['created_at' => now(), 'updated_at' => now()];
    DB::table('gastos')->insert(['sucursal_id' => $this->base['sucursal'], 'categoria' => 'Combustible', 'descripcion' => 'Bencina', 'monto' => 45000, 'fecha' => $hoy, ...$marcas]);
    DB::table('gastos')->insert(['sucursal_id' => $this->base['sucursal'], 'categoria' => 'Otros', 'descripcion' => 'Eliminado', 'monto' => 999, 'fecha' => $hoy, 'deleted_at' => now(), ...$marcas]);
    // Una compra anotada a mano también aparece en el detalle de compras
    DB::table('gastos')->insert(['sucursal_id' => $this->base['sucursal'], 'categoria' => 'Compra de mercadería', 'descripcion' => 'Reposición anotada a mano', 'monto' => 100000, 'fecha' => $hoy, ...$marcas]);
    $this->actingAs($this->admin)->postJson("/api/productos/{$this->base['producto']}/ingresos", ['cantidad' => 2, 'costo_unitario' => 300000, 'documento' => 'F-9'])->assertOk();

    $this->get("/api/gastos/mensual.pdf?mes=$mes")->assertOk()->assertHeader('content-type', 'application/pdf');
    $filas = collect(filasExcel($this, "/api/gastos/mensual.xlsx?mes=$mes"));
    $primera = $filas->pluck(0);
    $totales = $filas->filter(fn (array $f) => $f[0] === 'Total')->values();

    expect($primera)->toContain('Resumen por categoría', 'Detalle de gastos', 'Compras de mercadería (incluidas en el detalle)')
        // Resumen, detalle y compras: las compras ya están dentro de los 745.000
        ->and($totales[0][2])->toEqual(745000)
        ->and($totales[1][5])->toEqual(745000)
        ->and($totales[2][5])->toEqual(700000)
        ->and($totales[2][3])->toEqual(2)
        ->and($filas->flatten())->toContain('F-9')->not->toContain('Eliminado');
});

it('exporta el stock actual de todos los productos y marca el crsítico', function () {
    DB::table('productos')->where('id', $this->base['producto'])->update(['stock' => 0]);
    $this->actingAs($this->usuario('Coordinador'));

    $this->get('/api/inventario/stock.pdf')->assertOk()->assertHeader('content-type', 'application/pdf');
    $filas = filasExcel($this, '/api/inventario/stock.xlsx');
    $producto = collect($filas)->firstWhere(1, 'Imperial Roble');

    expect($producto[4])->toEqual(0)
        ->and($producto[6])->toBe('Sin stock');
});

it('limita cada exportable a quien corresponde', function () {
    $this->actingAs($this->usuario('Coordinador'))->getJson('/api/gastos/mensual.pdf')->assertForbidden();
    $this->getJson('/api/gastos/mensual.xlsx')->assertForbidden();

    $this->actingAs($this->usuario('Operario'))->getJson('/api/inventario/stock.pdf')->assertForbidden();
    $this->getJson('/api/inventario/stock.xlsx')->assertForbidden();
});
