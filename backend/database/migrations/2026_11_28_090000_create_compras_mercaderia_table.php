<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Costo de cada ingreso de mercadería. Queda pendiente hasta que el administrador lo valida
        // (y entonces se crea el gasto) o lo descarta porque no corresponde a una compra.
        // Va aparte porque los movimientos de stock no se pueden modificar.

        Schema::create('compras_mercaderia', function (Blueprint $table) {
            $table->id();
            $table->foreignId('movimiento_id')->unique()->constrained('movimientos_stock')->restrictOnDelete()->restrictOnUpdate();
            $table->bigInteger('costo_informado')->nullable();
            $table->bigInteger('costo_unitario')->nullable();
            $table->string('estado', 12)->default('pendiente');
            $table->foreignId('gasto_id')->nullable()->constrained('gastos')->restrictOnDelete()->restrictOnUpdate();
            $table->string('motivo_descarte', 250)->nullable();
            $table->foreignId('resuelta_por')->nullable()->constrained('usuarios')->restrictOnDelete()->restrictOnUpdate();
            $table->timestamp('resuelta_at', 0)->nullable();
            $table->timestamps(0);
            $table->bigInteger('created_by')->nullable();
            $table->bigInteger('updated_by')->nullable();
            $table->softDeletes('deleted_at', 0);
        });

        DB::statement(<<<'SQL'
            ALTER TABLE compras_mercaderia
                ADD CONSTRAINT compras_estado_check CHECK (estado IN ('pendiente', 'validada', 'descartada')),
                ADD CONSTRAINT compras_informado_check CHECK (costo_informado IS NULL OR costo_informado > 0),
                ADD CONSTRAINT compras_unitario_check CHECK (costo_unitario IS NULL OR costo_unitario > 0),
                ADD CONSTRAINT compras_validada_check CHECK (estado <> 'validada' OR (costo_unitario IS NOT NULL AND gasto_id IS NOT NULL)),
                ADD CONSTRAINT compras_descartada_check CHECK (estado <> 'descartada' OR motivo_descarte IS NOT NULL)
        SQL);

        DB::statement("CREATE INDEX compras_pendientes_idx ON compras_mercaderia (id) WHERE estado = 'pendiente' AND deleted_at IS NULL");
    }

    public function down(): void
    {
        Schema::dropIfExists('compras_mercaderia');
    }
};
