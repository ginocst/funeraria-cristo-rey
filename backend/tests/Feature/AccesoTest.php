<?php

use Illuminate\Support\Facades\DB;

it('bloquea desde el sexto intento fallido y deja el bloqueo en la bitácora', function () {
    $usuario = $this->usuario('Operario');
    $intento = ['email' => $usuario->email, 'password' => 'clave-equivocada'];

    foreach (range(1, 5) as $n) {
        $this->postJson('/api/auth/login', $intento)->assertUnprocessable();
    }

    expect(DB::table('auditorias')->where('accion', 'bloqueo_por_intentos')->count())->toBe(0);

    $this->postJson('/api/auth/login', $intento)->assertTooManyRequests()->assertHeader('Retry-After');

    $bloqueo = DB::table('auditorias')->where('accion', 'bloqueo_por_intentos')->sole();
    expect(json_decode($bloqueo->despues, true))->toBe(['email' => $usuario->email]);
});
