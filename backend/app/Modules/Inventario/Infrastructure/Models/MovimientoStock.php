<?php

namespace App\Modules\Inventario\Infrastructure\Models;

use App\Shared\Infrastructure\Trazable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Libro inmutable de entradas y salidas (sin borrado lógico: nunca cambia)
 *
 * @property int $producto_id
 * @property int|null $proveedor_id
 * @property int $cantidad
 * @property string|null $documento
 * @property Carbon $created_at
 */
class MovimientoStock extends Model
{
    use Trazable;

    protected $table = 'movimientos_stock';

    protected $fillable = ['producto_id', 'solicitud_id', 'proveedor_id', 'tipo', 'cantidad', 'stock_resultante', 'motivo', 'documento'];
}
