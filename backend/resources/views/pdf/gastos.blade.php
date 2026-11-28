@php($f = \App\Modules\Reportes\Application\Formato::class)
@php($dia = fn ($fecha) => \Carbon\Carbon::parse($fecha)->format('d/m/Y'))
@extends('pdf.layout')
@section('titulo', 'Reporte de gastos')
@section('subtitulo', $f::mesLargo($mes))
@section('contenido')
<table width="100%" class="caja">
    <tr>
        <td>Gastos registrados<br><span class="total">{{ $totales['cantidad'] }}</span></td>
        <td>Monto total<br><span class="total">{{ $f::pesos($totales['monto']) }}</span></td>
    </tr>
</table>

<div class="bloque">
    <h2>Resumen por categoría</h2>
    <table class="datos">
        <tr>
            <th>Categoría</th>
            <th class="num">Registros</th>
            <th class="num">Monto</th>
        </tr>
        @forelse($por_categoria as $r)
        <tr>
            <td>{{ $r['nombre'] }}</td>
            <td class="num">{{ $r['cantidad'] }}</td>
            <td class="num">{{ $f::pesos($r['monto']) }}</td>
        </tr>
        @empty
        <tr>
            <td colspan="3">Sin gastos en el mes.</td>
        </tr>
        @endforelse
    </table>
</div>

<h2>Detalle de gastos</h2>
<table class="datos">
    <tr>
        <th>Fecha</th>
        <th>Categoría</th>
        <th>Descripción</th>
        <th>Sucursal</th>
        <th class="num">Monto</th>
    </tr>
    @forelse($gastos as $g)
    <tr>
        <td style="white-space:nowrap">{{ $dia($g->fecha) }}</td>
        <td>{{ $g->categoria }}</td>
        <td>{{ $g->descripcion }}@if($g->proveedor)<br><span class="sub">{{ $g->proveedor }}</span>@endif</td>
        <td>{{ $g->sucursal ?? '—' }}</td>
        <td class="num">{{ $f::pesos($g->monto) }}</td>
    </tr>
    @empty
    <tr>
        <td colspan="5">Sin gastos en el mes.</td>
    </tr>
    @endforelse
</table>

<h2>Compras de mercadería (incluidas en el detalle)</h2>
<table class="datos">
    <tr>
        <th>Fecha</th>
        <th>Producto</th>
        <th>Factura o guía</th>
        <th>Recibió</th>
        <th class="num">Unid.</th>
        <th class="num">Costo c/u</th>
        <th class="num">Total</th>
    </tr>
    @forelse($compras as $c)
    <tr>
        <td style="white-space:nowrap">{{ $dia($c->fecha) }}</td>
        <td>{{ $c->producto ?? $c->descripcion }}@if($c->codigo)<br><span class="sub">{{ $c->codigo }}</span>@endif</td>
        <td>{{ $c->documento ?? '—' }}</td>
        <td>{{ $c->recibido_por ?? '—' }}</td>
        <td class="num">{{ $c->cantidad ?? '—' }}</td>
        <td class="num">{{ $c->costo_unitario === null ? '—' : $f::pesos($c->costo_unitario) }}</td>
        <td class="num">{{ $f::pesos($c->monto) }}</td>
    </tr>
    @empty
    <tr>
        <td colspan="7">Sin compras de mercadería en el mes.</td>
    </tr>
    @endforelse
</table>
@endsection