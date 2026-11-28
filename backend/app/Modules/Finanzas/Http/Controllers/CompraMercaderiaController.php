<?php

namespace App\Modules\Finanzas\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Finanzas\Application\ComprasMercaderia;
use App\Modules\Finanzas\Infrastructure\Models\CompraMercaderia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Compras de mercadería por validar (solo quien gestiona los gastos) */
class CompraMercaderiaController extends Controller
{
    public function __construct(private ComprasMercaderia $compras) {}

    /** Las pendientes, de la más antigua a la más nueva */
    public function index(): JsonResponse
    {
        $pendientes = CompraMercaderia::query()
            ->join('movimientos_stock as m', 'm.id', '=', 'compras_mercaderia.movimiento_id')
            ->join('productos as p', 'p.id', '=', 'm.producto_id')
            ->leftJoin('proveedores as pr', 'pr.id', '=', 'm.proveedor_id')
            ->leftJoin('usuarios as u', 'u.id', '=', 'm.created_by')
            ->where('compras_mercaderia.estado', 'pendiente')
            ->orderBy('compras_mercaderia.id')
            ->get([
                'compras_mercaderia.id',
                'compras_mercaderia.costo_informado',
                'compras_mercaderia.costo_unitario',
                'compras_mercaderia.created_at',
                'm.cantidad',
                'm.documento',
                // El texto que se pone solo cuando no escriben nada no es una observación
                DB::raw("NULLIF(m.motivo, 'Ingreso de mercadería') as observacion"),
                'p.codigo',
                'p.nombre as producto',
                'pr.nombre as proveedor',
                'u.nombre as recibido_por',
                'u.sucursal_id',
            ]);

        return response()->json($pendientes);
    }

    public function validar(Request $request, int $id): JsonResponse
    {
        $d = $request->validate([
            'costo_unitario' => ['required', 'integer', 'min:1', 'max:100000000'],
            'sucursal_id' => ['required', 'integer', Rule::exists('sucursales', 'id')->whereNull('deleted_at')],
        ]);

        return response()->json($this->compras->validar($id, (int) $d['costo_unitario'], (int) $d['sucursal_id'], $request->user()));
    }

    public function descartar(Request $request, int $id): JsonResponse
    {
        return response()->json($this->compras->descartar($id, $this->motivo($request), $request->user()));
    }

    public function reabrir(Request $request, int $id): JsonResponse
    {
        return response()->json($this->compras->reabrir($id, $this->motivo($request)));
    }

    public function anular(Request $request, int $id): JsonResponse
    {
        return response()->json($this->compras->anularIngreso($id, $this->motivo($request), $request->user()));
    }

    private function motivo(Request $request): string
    {
        return $request->validate(['motivo' => ['required', 'string', 'min:5', 'max:250']])['motivo'];
    }
}
