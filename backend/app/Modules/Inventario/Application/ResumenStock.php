<?php

namespace App\Modules\Inventario\Application;

use App\Modules\Inventario\Domain\Stock;
use App\Modules\Inventario\Infrastructure\Models\Producto;

/** Existencias de todos los productos en el momento de pedirlas, para los exportables */
class ResumenStock
{
    private const TIPOS = ['ataud' => 'Ataúd', 'urna' => 'Urna', 'urna_cremacion' => 'Urna de cremación', 'elemento' => 'Elemento'];

    public function actual(): array
    {
        $productos = Producto::with('proveedor:id,nombre')->orderBy('codigo')->get()->map(fn (Producto $p) => [
            'codigo' => $p->codigo,
            'nombre' => $p->nombre,
            'tipo' => self::TIPOS[$p->tipo] ?? $p->tipo,
            'proveedor' => $p->proveedor?->nombre,
            'stock' => $p->stock,
            'minimo' => $p->umbral_minimo,
            'critico' => Stock::esCritico($p->stock, $p->umbral_minimo),
            'estado' => match (true) {
                $p->stock === 0 => 'Sin stock',
                Stock::esCritico($p->stock, $p->umbral_minimo) => 'Stock crítico',
                default => 'Normal',
            },
        ]);

        return [
            'productos' => $productos->all(),
            'totales' => [
                'productos' => $productos->count(),
                'unidades' => (int) $productos->sum('stock'),
                'criticos' => $productos->where('critico', true)->count(),
            ],
        ];
    }
}
