<?php

use App\Modules\Notificaciones\Application\ProcesarOutbox;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Escenario;

beforeEach(function () {
    $this->base = Escenario::base();
    $this->admin = $this->usuario('Administrador');
    $this->operario = $this->usuario('Operario');
});

function ingresarMercaderia($prueba, $usuario, array $datos = [])
{
    return $prueba->actingAs($usuario)->postJson("/api/productos/{$prueba->base['producto']}/ingresos", ['cantidad' => 3, 'documento' => 'F-1234', ...$datos]);
}

it('deja pendiente el ingreso de un empleado, sin gasto, y avisa al administrador', function () {
    ingresarMercaderia($this, $this->operario, ['costo_unitario' => 200000])->assertOk()->assertJsonPath('stock', 4);
    app(ProcesarOutbox::class)->lote();

    $this->actingAs($this->admin)->getJson('/api/compras-pendientes')->assertOk()->assertJsonCount(1)
        ->assertJsonPath('0.costo_informado', 200000)
        ->assertJsonPath('0.cantidad', 3)
        ->assertJsonPath('0.observacion', null)
        ->assertJsonPath('0.recibido_por', $this->operario->nombre);
    $aviso = DB::table('avisos')->where('usuario_id', $this->admin->id)->where('titulo', 'Compra por validar')->first();
    expect(DB::table('gastos')->count())->toBe(0)
        ->and($aviso->enlace)->toBe('/gastos')
        ->and($aviso->mensaje)->toContain('3 ×');
});

it('permite corregir el costo al validar y crea un solo gasto con el costo corregido', function () {
    ingresarMercaderia($this, $this->operario, ['costo_unitario' => 2000000])->assertOk();
    $id = DB::table('compras_mercaderia')->value('id');
    $validar = fn () => $this->actingAs($this->admin)->postJson("/api/compras-pendientes/$id/validar", ['costo_unitario' => 200000, 'sucursal_id' => $this->base['sucursal']]);

    $validar()->assertOk()->assertJsonPath('estado', 'validada')->assertJsonPath('costo_informado', 2000000)->assertJsonPath('costo_unitario', 200000);
    $validar()->assertStatus(409);

    $gasto = DB::table('gastos')->sole();
    expect($gasto->monto)->toBe(600000)
        ->and($gasto->categoria)->toBe('Compra de mercadería')
        ->and($gasto->descripcion)->toStartWith('Compra 3 × ')->toEndWith('doc. F-1234')
        ->and($gasto->fecha)->toBe(now('America/Santiago')->toDateString());
    $this->getJson('/api/compras-pendientes')->assertJsonCount(0);
});

it('acepta un ingreso sin costo y exige indicarlo al validar', function () {
    ingresarMercaderia($this, $this->usuario('Coordinador'))->assertOk();
    $id = DB::table('compras_mercaderia')->value('id');

    $this->actingAs($this->admin)->postJson("/api/compras-pendientes/$id/validar", ['sucursal_id' => $this->base['sucursal']])
        ->assertUnprocessable()->assertJsonValidationErrors('costo_unitario');
});

it('registra el gasto de inmediato cuando el administrador ingresa con costo', function () {
    ingresarMercaderia($this, $this->admin, ['costo_unitario' => 150000])->assertOk();

    expect(DB::table('gastos')->sole()->monto)->toBe(450000)
        ->and(DB::table('gastos')->value('sucursal_id'))->toBe($this->admin->sucursal_id)
        ->and(DB::table('compras_mercaderia')->value('estado'))->toBe('validada');
});

it('descarta un ingreso que no es compra, con su motivo y sin crear gasto', function () {
    ingresarMercaderia($this, $this->operario)->assertOk();
    $id = DB::table('compras_mercaderia')->value('id');
    $this->actingAs($this->admin);

    $this->postJson("/api/compras-pendientes/$id/descartar")->assertUnprocessable()->assertJsonValidationErrors('motivo');
    $this->postJson("/api/compras-pendientes/$id/descartar", ['motivo' => 'Devolución de un préstamo'])->assertOk()->assertJsonPath('estado', 'descartada');
    $this->postJson("/api/compras-pendientes/$id/validar", ['costo_unitario' => 100000, 'sucursal_id' => $this->base['sucursal']])->assertStatus(409);
    expect(DB::table('gastos')->count())->toBe(0);
});

it('rechaza un costo cuyo total es imposible y no mueve el stock', function () {
    ingresarMercaderia($this, $this->operario, ['costo_unitario' => 90000000])->assertUnprocessable();

    expect(DB::table('productos')->where('id', $this->base['producto'])->value('stock'))->toBe(1)
        ->and(DB::table('compras_mercaderia')->count())->toBe(0);
});

it('no deja que un coordinador ni un operario validen compras', function () {
    ingresarMercaderia($this, $this->operario, ['costo_unitario' => 200000])->assertOk();
    $id = DB::table('compras_mercaderia')->value('id');

    foreach (['Coordinador', 'Operario'] as $rol) {
        $this->actingAs($this->usuario($rol))->getJson('/api/compras-pendientes')->assertForbidden();
        $this->postJson("/api/compras-pendientes/$id/validar", ['costo_unitario' => 1, 'sucursal_id' => $this->base['sucursal']])->assertForbidden();
    }
});

/** Ingreso de 3 unidades ya validado a $200.000 cada una; devuelve el id de la compra */
function compraValidada($prueba): int
{
    ingresarMercaderia($prueba, $prueba->admin, ['costo_unitario' => 200000])->assertOk();

    return DB::table('compras_mercaderia')->value('id');
}

it('al corregir el costo quita el gasto y deja la compra para validar de nuevo', function () {
    $id = compraValidada($this);

    $this->postJson("/api/compras/$id/reabrir")->assertUnprocessable()->assertJsonValidationErrors('motivo');
    $this->postJson("/api/compras/$id/reabrir", ['motivo' => 'La factura decía otro valor'])->assertOk();

    $this->getJson('/api/gastos')->assertJsonPath('total', 0);
    $this->getJson('/api/compras-pendientes')->assertJsonPath('0.costo_unitario', 200000);
    $this->postJson("/api/compras-pendientes/$id/validar", ['costo_unitario' => 180000, 'sucursal_id' => $this->base['sucursal']])->assertOk();
    expect(DB::table('gastos')->whereNull('deleted_at')->sole()->monto)->toBe(540000)
        ->and(DB::table('productos')->where('id', $this->base['producto'])->value('stock'))->toBe(4);
});

it('al anular el ingreso retira las unidades con un movimiento contrario y quita el gasto', function () {
    $id = compraValidada($this);

    $this->postJson("/api/compras/$id/anular", ['motivo' => 'Se anotó la cantidad equivocada'])->assertOk();

    $movimientos = DB::table('movimientos_stock')->where('producto_id', $this->base['producto'])->orderBy('id')->pluck('cantidad')->all();
    expect($movimientos)->toBe([3, -3])
        ->and(DB::table('productos')->where('id', $this->base['producto'])->value('stock'))->toBe(1)
        ->and(DB::table('gastos')->whereNull('deleted_at')->count())->toBe(0);
    $this->postJson("/api/compras/$id/anular", ['motivo' => 'Otra vez por error'])->assertStatus(409);
});

it('anula también un ingreso que aún estaba por validar', function () {
    ingresarMercaderia($this, $this->operario)->assertOk();
    $id = DB::table('compras_mercaderia')->value('id');

    $this->actingAs($this->admin)->postJson("/api/compras/$id/anular", ['motivo' => 'Nunca llegó el pedido'])->assertOk();

    expect(DB::table('productos')->where('id', $this->base['producto'])->value('stock'))->toBe(1);
    $this->getJson('/api/compras-pendientes')->assertJsonCount(0);
});

it('no anula el ingreso si las unidades ya salieron, y conserva el gasto', function () {
    $id = compraValidada($this);
    DB::table('productos')->where('id', $this->base['producto'])->update(['stock' => 2]);

    $this->postJson("/api/compras/$id/anular", ['motivo' => 'Se anotó la cantidad equivocada'])->assertStatus(409);

    expect(DB::table('gastos')->whereNull('deleted_at')->count())->toBe(1)
        ->and(DB::table('compras_mercaderia')->value('estado'))->toBe('validada')
        ->and(DB::table('productos')->where('id', $this->base['producto'])->value('stock'))->toBe(2);
});

it('no deja eliminar ni cambiar el monto del gasto de una compra por fuera', function () {
    compraValidada($this);
    $gasto = DB::table('gastos')->sole();
    $datos = ['sucursal_id' => $gasto->sucursal_id, 'categoria' => $gasto->categoria, 'descripcion' => 'Compra revisada', 'monto' => $gasto->monto, 'fecha' => $gasto->fecha];

    $this->getJson('/api/gastos')->assertJsonPath('data.0.compra.gasto_id', $gasto->id);
    $this->deleteJson("/api/gastos/{$gasto->id}")->assertStatus(409);
    $this->putJson("/api/gastos/{$gasto->id}", [...$datos, 'monto' => 1])->assertUnprocessable()->assertJsonValidationErrors('monto');
    $this->putJson("/api/gastos/{$gasto->id}", $datos)->assertOk();
});
