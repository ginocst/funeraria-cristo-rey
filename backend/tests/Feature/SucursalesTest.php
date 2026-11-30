<?php

use App\Modules\Identidad\Infrastructure\Models\Sucursal;
use Tests\Feature\Escenario;

it('no da de baja una sucursal con registros asociados', function () {
    $admin = $this->usuario('Administrador');
    $base = Escenario::base();
    Escenario::expediente($base['sucursal']);

    $this->actingAs($admin)->deleteJson('/api/sucursales/'.$base['sucursal'])
        ->assertConflict()->assertJsonPath('codigo', 'en_uso');

    expect(Sucursal::find($base['sucursal']))->not->toBeNull();
});

it('da de baja una sucursal sin registros y conserva la fila', function () {
    $admin = $this->usuario('Administrador');
    $nueva = $this->actingAs($admin)->postJson('/api/sucursales', ['nombre' => 'Sucursal sin uso'])->json('id');

    $this->actingAs($admin)->deleteJson("/api/sucursales/$nueva")->assertNoContent();

    expect(Sucursal::find($nueva))->toBeNull()
        ->and(Sucursal::withTrashed()->find($nueva)->deleted_at)->not->toBeNull();
});
