<?php

namespace App\Modules\Finanzas\Infrastructure\Models;

use App\Modules\Identidad\Infrastructure\Models\Sucursal;
use App\Modules\Inventario\Infrastructure\Models\Proveedor;
use App\Shared\Infrastructure\ModeloBase;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Gasto extends ModeloBase
{
    protected $table = 'gastos';

    protected $fillable = ['sucursal_id', 'proveedor_id', 'categoria', 'descripcion', 'monto', 'fecha'];

    protected $casts = ['monto' => 'integer', 'fecha' => 'date:Y-m-d'];

    /**
     * El ingreso de mercadería del que nació el gasto, si vino de uno
     *
     * @return HasOne<CompraMercaderia, $this>
     */
    public function compra(): HasOne
    {
        return $this->hasOne(CompraMercaderia::class)->where('estado', 'validada');
    }

    /** @return BelongsTo<Sucursal, $this> */
    public function sucursal(): BelongsTo
    {
        return $this->belongsTo(Sucursal::class);
    }

    /** @return BelongsTo<Proveedor, $this> */
    public function proveedor(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class);
    }
}
