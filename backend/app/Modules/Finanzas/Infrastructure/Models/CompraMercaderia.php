<?php

namespace App\Modules\Finanzas\Infrastructure\Models;

use App\Modules\Inventario\Infrastructure\Models\MovimientoStock;
use App\Shared\Infrastructure\ModeloBase;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $movimiento_id
 * @property int|null $costo_informado
 * @property int|null $costo_unitario
 * @property string $estado
 * @property int|null $gasto_id
 */
class CompraMercaderia extends ModeloBase
{
    protected $table = 'compras_mercaderia';

    protected $fillable = ['movimiento_id', 'costo_informado', 'costo_unitario', 'estado', 'gasto_id', 'motivo_descarte', 'resuelta_por', 'resuelta_at'];

    protected $casts = ['costo_informado' => 'integer', 'costo_unitario' => 'integer', 'resuelta_at' => 'datetime'];

    /** @return BelongsTo<MovimientoStock, $this> */
    public function movimiento(): BelongsTo
    {
        return $this->belongsTo(MovimientoStock::class, 'movimiento_id');
    }
}
