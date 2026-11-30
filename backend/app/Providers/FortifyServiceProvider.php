<?php

namespace App\Providers;

use App\Modules\Identidad\Infrastructure\Models\Usuario;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Solo cuentas activas y no eliminadas pueden autenticarse
        Fortify::authenticateUsing(function (Request $request) {
            $usuario = Usuario::whereRaw('lower(email) = ?', [Str::lower((string) $request->input('email'))])->first();

            return $usuario && $usuario->activo && Hash::check((string) $request->input('password'), $usuario->password) ? $usuario : null;
        });

        // Límite progresivo desde el quinto intento: 5 por minuto y 20 por hora por cuenta e IP
        RateLimiter::for('login', function (Request $request) {
            $clave = Str::transliterate(Str::lower((string) $request->input(Fortify::username())).'|'.$request->ip());

            // Con un limitador propio, Fortify no emite Lockout: se emite aquí para que el
            // bloqueo quede en la bitácora
            $bloquear = function (Request $request, array $cabeceras) {
                event(new Lockout($request));

                return response()->json(['message' => 'Demasiados intentos. Espere un momento.'], 429, $cabeceras);
            };

            return [
                Limit::perMinute(5)->by($clave)->response($bloquear),
                Limit::perHour(20)->by($clave)->response($bloquear),
            ];
        });

        RateLimiter::for('two-factor', fn (Request $request) => Limit::perMinute(5)->by($request->session()->get('login.id')));
    }
}
