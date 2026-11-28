@extends('pdf.layout')
@section('titulo', 'Stock actual')
@section('subtitulo', 'Existencias al '.\App\Shared\Infrastructure\HoraLocal::formato(now()))
@section('contenido')
<table width="100%" class="caja">
    <tr>
        <td>Productos<br><span class="total">{{ $totales['productos'] }}</span></td>
        <td>Unidades en stock<br><span class="total">{{ $totales['unidades'] }}</span></td>
        <td>En stock crítico<br><span class="total">{{ $totales['criticos'] }}</span></td>
    </tr>
</table>

<h2>Productos</h2>
<table class="datos">
    <tr>
        <th>Código</th>
        <th>Producto</th>
        <th>Tipo</th>
        <th class="num">Stock</th>
        <th class="num">Mínimo</th>
        <th>Estado</th>
    </tr>
    @forelse($productos as $p)
    <tr>
        <td style="white-space:nowrap">{{ $p['codigo'] }}</td>
        <td>{{ $p['nombre'] }}@if($p['proveedor'])<br><span class="sub">{{ $p['proveedor'] }}</span>@endif</td>
        <td>{{ $p['tipo'] }}</td>
        <td class="num">{{ $p['stock'] }}</td>
        <td class="num">{{ $p['minimo'] }}</td>
        <td @if($p['critico']) style="color:#8f1d24;font-weight:bold" @endif>{{ $p['estado'] }}</td>
    </tr>
    @empty
    <tr>
        <td colspan="6">No hay productos registrados.</td>
    </tr>
    @endforelse
</table>
@endsection