<?php

/**
 * Prueba de concurrencia: dos procesos compiten a la vez por el mismo recurso. En cada
 * intento exactamente uno debe lograrlo y el otro ser rechazado (cero dobles reservas).
 * Alterna cuatro recursos: última unidad en stock, vehículo, integrante del equipo y sala.
 *
 * Usa los casos de uso reales contra PostgreSQL y requiere la extensión pcntl (Linux).
 * BORRA la base indicada, por eso su nombre debe terminar en «concurrencia»:
 *
 *   createdb funeraria_concurrencia
 *   DB_DATABASE=funeraria_concurrencia php tests/Concurrencia/reservas.php 1000
 */

use App\Modules\Identidad\Infrastructure\Models\Sucursal;
use App\Modules\Identidad\Infrastructure\Models\Usuario;
use App\Modules\Solicitudes\Application\GestionSolicitudes;
use App\Shared\Domain\ReglaNegocioException;
use Database\Seeders\CatalogoBaseSeeder;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

const SALA = 'Sala Velatoria Principal, Calle Lautaro 195, Temuco';
const ACEPTADO = 0;
const RECHAZADO = 10;

$base = DB::connection()->getDatabaseName();
if (! str_ends_with($base, 'concurrencia') || $app->isProduction()) {
    fwrite(STDERR, "La base «{$base}» no es de concurrencia o el entorno es de producción: no se hace nada.\n");
    exit(2);
}
$intentos = max(1, (int) ($argv[1] ?? 1000));

Artisan::call('migrate:fresh', ['--force' => true]);
Artisan::call('db:seed', ['--class' => CatalogoBaseSeeder::class, '--force' => true]);

$ahora = ['created_at' => now(), 'updated_at' => now()];
$sucursal = Sucursal::firstOrCreate(['nombre' => 'Temuco'])->id;
$persona = function (string $rol, int $n) use ($sucursal): Usuario {
    $u = Usuario::create(['nombre' => "$rol $n", 'rut' => (20_000_000 + $n).'-1', 'email' => "$n@concurrencia.test",
        'password' => 'Clave-Segura-2026', 'sucursal_id' => $sucursal, 'activo' => true]);
    $u->asignarRolBase($rol);

    return $u;
};
Auth::setUser($persona('Administrador', 1));
$operarios = [$persona('Operario', 2)->id, $persona('Operario', 3)->id];
$vehiculos = array_map(fn (int $n) => DB::table('vehiculos')->insertGetId(['nombre' => "Carroza $n", 'tipo' => 'carroza', 'origen' => 'propio', 'activo' => true, ...$ahora]), [1, 2]);
$efectivo = DB::table('medios_pago')->where('nombre', 'Efectivo')->value('id');
$cliente = DB::table('clientes')->insertGetId(['rut' => '11111111-1', 'nombre' => 'Cliente', ...$ahora]);

$expediente = function () use ($cliente, $sucursal, $ahora): int {
    $difunto = DB::table('difuntos')->insertGetId(['nombre' => 'Difunto', 'fecha_fallecimiento' => now()->toDateString(), ...$ahora]);

    return DB::table('expedientes')->insertGetId(['cliente_id' => $cliente, 'sucursal_id' => $sucursal, 'difunto_id' => $difunto, ...$ahora]);
};

/** Lanza las acciones en procesos separados que parten a la vez y devuelve sus resultados */
$competir = function (array $acciones): array {
    // Se cierra antes de bifurcar para que ningún proceso herede la conexión: cada uno abre la
    // suya al consultar (con disconnect, también los servicios que ya guardaban la conexión)
    DB::disconnect();
    $partida = microtime(true) + 0.02;
    $procesos = [];
    foreach ($acciones as $accion) {
        $pid = pcntl_fork();
        if ($pid === 0) {
            while (microtime(true) < $partida) {
                usleep(100);
            }
            try {
                $accion();
                exit(ACEPTADO);
            } catch (ReglaNegocioException) {
                exit(RECHAZADO);
            } catch (QueryException $e) {
                // 23P01: la restricción de exclusión de PostgreSQL rechazó el cruce
                if ($e->getCode() === '23P01') {
                    exit(RECHAZADO);
                }
                fwrite(STDERR, $e->getMessage()."\n");
                exit(20);
            } catch (Throwable $e) {
                fwrite(STDERR, $e->getMessage()."\n");
                exit(30);
            }
        }
        $procesos[] = $pid;
    }

    return array_map(function (int $pid): int {
        pcntl_waitpid($pid, $estado);

        return pcntl_wexitstatus($estado);
    }, $procesos);
};

$tipos = ['última unidad', 'vehículo', 'integrante', 'sala'];
$resumen = array_fill_keys($tipos, ['intentos' => 0, 'correctos' => 0, 'dobles' => 0, 'otros' => 0]);
$inicio = microtime(true);

for ($i = 0; $i < $intentos; $i++) {
    $tipo = $tipos[$i % 4];
    // Cada intento usa su propio tramo de fechas para no chocar con los anteriores
    $traslado = now()->addDays(3 + $i * 3)->setTime(15, 0);
    $producto = DB::table('productos')->insertGetId(['codigo' => "C-$i", 'nombre' => 'Ataúd', 'tipo' => 'ataud', 'precio' => 100000,
        'stock' => $tipo === 'última unidad' ? 1 : 2, 'umbral_minimo' => 0, 'publico' => false, ...$ahora]);

    $datos = [];
    foreach ([0, 1] as $k) {
        $datos[] = [
            'expediente_id' => $expediente(), 'sucursal_id' => $sucursal, 'valor_servicio' => 100000, 'descuento' => 0,
            'velatorio_inicio' => $traslado->copy()->subHours(20)->toIso8601String(),
            'lugar_velatorio' => $tipo === 'sala' ? SALA : 'Domicilio particular',
            'traslado_at' => $traslado->toIso8601String(), 'lugar_sepultura' => 'Cementerio',
            'productos' => [['producto_id' => $producto, 'cantidad' => 1]],
            'vehiculo_id' => $vehiculos[$tipo === 'vehículo' ? 0 : $k],
            'equipo' => [$operarios[$tipo === 'integrante' ? 0 : $k]],
        ];
    }
    $expedientes = array_column($datos, 'expediente_id');

    if ($tipo === 'sala') {
        // La sala se ocupa al registrar: compiten dos registros
        $codigos = $competir(array_map(fn (array $d) => fn () => app(GestionSolicitudes::class)->crear($d), $datos));
        $logrados = DB::table('solicitudes')->whereIn('expediente_id', $expedientes)->count();
    } else {
        $ids = [];
        foreach ($datos as $d) {
            $ids[] = app(GestionSolicitudes::class)->crear($d)->id;
            DB::table('pagos')->insert(['expediente_id' => $d['expediente_id'], 'medio_pago_id' => $efectivo, 'tipo' => 'abono', 'monto' => 200000, ...$ahora]);
        }
        // Compiten dos aprobaciones
        $codigos = $competir(array_map(fn (int $id) => fn () => app(GestionSolicitudes::class)->aceptar($id), $ids));
        $logrados = DB::table('solicitudes')->whereIn('id', $ids)->where('estado', 'aceptada')->count();
    }

    sort($codigos);
    $stock = (int) DB::table('productos')->where('id', $producto)->value('stock');
    $stockCorrecto = $tipo === 'sala' ? $stock === 2 : $stock === ($tipo === 'última unidad' ? 0 : 1);

    $resumen[$tipo]['intentos']++;
    if ($logrados > 1) {
        $resumen[$tipo]['dobles']++;
    } elseif ($logrados === 1 && $codigos === [ACEPTADO, RECHAZADO] && $stockCorrecto) {
        $resumen[$tipo]['correctos']++;
    } else {
        $resumen[$tipo]['otros']++;
        fwrite(STDERR, "Intento $i ($tipo): resultados ".implode(',', $codigos).", logrados $logrados, stock $stock\n");
    }
}

$total = fn (string $campo) => array_sum(array_column($resumen, $campo));
printf("%-15s %9s %10s %8s %6s\n", 'Recurso', 'Intentos', 'Correctos', 'Dobles', 'Otros');
foreach ($resumen as $tipo => $r) {
    printf("%s%s %9d %10d %8d %6d\n", $tipo, str_repeat(' ', 15 - mb_strlen($tipo)), $r['intentos'], $r['correctos'], $r['dobles'], $r['otros']);
}
printf("%-15s %9d %10d %8d %6d\n", 'TOTAL', $total('intentos'), $total('correctos'), $total('dobles'), $total('otros'));
printf("Duración: %.0f s\n", microtime(true) - $inicio);

exit($total('correctos') === $intentos ? 0 : 1);
