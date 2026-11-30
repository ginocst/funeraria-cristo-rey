<?php

namespace App\Modules\Identidad\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Identidad\Infrastructure\Models\Sucursal;
use App\Shared\Domain\ReglaNegocioException;
use App\Shared\Http\CrudSimple;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SucursalController extends Controller
{
    use CrudSimple {
        destroy as crudDestroy;
    }

    /** Registros que pertenecen a una sucursal: mientras exista alguno, no se da de baja */
    private const ASOCIADOS = [
        'usuarios' => 'usuarios',
        'expedientes' => 'expedientes',
        'solicitudes' => 'solicitudes',
        'gastos' => 'gastos',
    ];

    public function destroy(int $id): JsonResponse
    {
        Sucursal::findOrFail($id);
        $enUso = array_keys(array_filter(
            self::ASOCIADOS,
            fn (string $tabla) => DB::table($tabla)->where('sucursal_id', $id)->whereNull('deleted_at')->exists(),
        ));

        if ($enUso) {
            throw ReglaNegocioException::conflicto('No se puede dar de baja la sucursal: tiene '.implode(', ', $enUso).' asociados.', 'en_uso');
        }

        return $this->crudDestroy($id);
    }

    protected function modelo(): string
    {
        return Sucursal::class;
    }

    protected function reglas(Request $request, $registro = null): array
    {
        return [
            'nombre' => ['required', 'string', 'max:120', Rule::unique('sucursales', 'nombre')->ignore($registro?->id)->whereNull('deleted_at')],
            'direccion' => ['nullable', 'string', 'max:200'],
            'telefono' => ['nullable', 'string', 'max:30'],
        ];
    }
}
