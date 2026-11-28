<?php

namespace App\Modules\Reportes\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Donaciones\Application\ResumenDonaciones;
use App\Modules\Donaciones\Infrastructure\Models\Organizacion;
use App\Modules\Expedientes\Infrastructure\Models\Expediente;
use App\Modules\Finanzas\Application\ResumenGastos;
use App\Modules\Finanzas\Infrastructure\Models\Comprobante;
use App\Modules\Inventario\Application\ResumenStock;
use App\Modules\Reportes\Application\Indicadores;
use App\Modules\Reportes\Infrastructure\Exports\DonacionesExport;
use App\Modules\Reportes\Infrastructure\Exports\GastosExport;
use App\Modules\Reportes\Infrastructure\Exports\PanelExport;
use App\Modules\Reportes\Infrastructure\Exports\ReporteMensualExport;
use App\Modules\Reportes\Infrastructure\Exports\StockExport;
use App\Modules\Solicitudes\Domain\EstadoSolicitud;
use App\Modules\Solicitudes\Infrastructure\Models\Solicitud;
use App\Shared\Contratos\IAuditoria;
use App\Shared\Contratos\IExpediente;
use App\Shared\Infrastructure\Parametros;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Documentos imprimibles y reportes: orden de servicio,
 * comprobante de pago, reporte mensual, panel, donaciones, gastos y stock en PDF y Excel.
 * Los PDF se entregan «inline» para verlos en la interfaz y descargarlos desde ahí
 */
class DocumentosPdfController extends Controller
{
    public function __construct(private IAuditoria $auditoria) {}

    public function ordenServicio(int $id, IExpediente $expedientes, Parametros $parametros): Response
    {
        $s = Solicitud::with([
            'expediente.cliente',
            'expediente.difunto',
            'expediente.actividades',
            'sucursal',
            'productos',
            'asignacion.vehiculo',
            'asignacion.equipo',
            'evaluador',
        ])->findOrFail($id);
        $this->auditoria->registrar('imprimir_orden', 'solicitudes', $id);

        return $this->pdf('pdf.orden', [
            'solicitud' => $s,
            'resumen' => $expedientes->resumenFinanciero($s->expediente_id),
            'presentacion' => $s->traslado_at?->copy()->subMinutes($parametros->entero('presentacion_previa_minutos')),
        ], 'orden-servicio-'.$s->expediente->codigo.'.pdf');
    }

    public function comprobante(int $id, IExpediente $expedientes): Response
    {
        $c = Comprobante::with(['pago.medioPago', 'pago.registradoPor'])->findOrFail($id);
        $expediente = Expediente::with('cliente', 'difunto')->findOrFail($c->pago->expediente_id);

        return $this->pdf('pdf.comprobante', [
            'comprobante' => $c,
            'pago' => $c->pago,
            'expediente' => $expediente,
            'resumen' => $expedientes->resumenFinanciero($expediente->id),
        ], 'comprobante-'.$c->folio.'.pdf');
    }

    public function mensualJson(Request $request, Indicadores $indicadores): JsonResponse
    {
        return response()->json($indicadores->mensual($this->mes($request)));
    }

    public function mensualPdf(Request $request, Indicadores $indicadores): Response
    {
        $datos = $indicadores->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_mensual_pdf', 'reportes', $mes);

        return $this->pdf('pdf.reporte-mensual', $datos, "reporte-$mes.pdf");
    }

    public function mensualExcel(Request $request, Indicadores $indicadores): BinaryFileResponse
    {
        $datos = $indicadores->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_mensual_excel', 'reportes', $mes);

        return Excel::download(new ReporteMensualExport($datos, $indicadores->detalleMensual($mes)), "reporte-$mes.xlsx");
    }

    public function panelPdf(Request $request, Indicadores $indicadores): Response
    {
        $datos = $this->datosPanel($request, $indicadores);
        $this->auditoria->registrar('panel_pdf', 'reportes');

        return $this->pdf('pdf.panel', $datos, 'panel-'.$this->hoy().'.pdf');
    }

    public function panelExcel(Request $request, Indicadores $indicadores): BinaryFileResponse
    {
        $datos = $this->datosPanel($request, $indicadores);
        $this->auditoria->registrar('panel_excel', 'reportes');

        return Excel::download(new PanelExport($datos), 'panel-'.$this->hoy().'.xlsx');
    }

    public function donacionesPdf(Request $request, ResumenDonaciones $resumen): Response
    {
        $datos = $resumen->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_donaciones_pdf', 'donaciones', $mes);

        return $this->pdf('pdf.donaciones', [...$datos, 'organizacion' => null], "donaciones-$mes.pdf");
    }

    public function donacionesExcel(Request $request, ResumenDonaciones $resumen): BinaryFileResponse
    {
        $datos = $resumen->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_donaciones_excel', 'donaciones', $mes);

        return Excel::download(new DonacionesExport($datos), "donaciones-$mes.xlsx");
    }

    public function donacionesOrganizacionPdf(int $id, Request $request, ResumenDonaciones $resumen): Response
    {
        $organizacion = Organizacion::with('categoria')->findOrFail($id);
        $datos = $resumen->mensual($mes = $this->mes($request), $id);
        $this->auditoria->registrar('reporte_donaciones_pdf', 'organizaciones', $id, null, ['mes' => $mes]);

        return $this->pdf('pdf.donaciones', [...$datos, 'organizacion' => $organizacion], "donaciones-organizacion-$id-$mes.pdf");
    }

    public function gastosPdf(Request $request, ResumenGastos $resumen): Response
    {
        $datos = $resumen->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_gastos_pdf', 'gastos', $mes);

        return $this->pdf('pdf.gastos', $datos, "gastos-$mes.pdf");
    }

    public function gastosExcel(Request $request, ResumenGastos $resumen): BinaryFileResponse
    {
        $datos = $resumen->mensual($mes = $this->mes($request));
        $this->auditoria->registrar('reporte_gastos_excel', 'gastos', $mes);

        return Excel::download(new GastosExport($datos), "gastos-$mes.xlsx");
    }

    public function stockPdf(ResumenStock $resumen): Response
    {
        $this->auditoria->registrar('reporte_stock_pdf', 'productos');

        return $this->pdf('pdf.stock', $resumen->actual(), 'stock-'.$this->hoy().'.pdf');
    }

    public function stockExcel(ResumenStock $resumen): BinaryFileResponse
    {
        $this->auditoria->registrar('reporte_stock_excel', 'productos');

        return Excel::download(new StockExport($resumen->actual()), 'stock-'.$this->hoy().'.xlsx');
    }

    /** Los mismos datos del panel en pantalla: sin montos para quien no tiene reportes financieros */
    private function datosPanel(Request $request, Indicadores $indicadores): array
    {
        $conMontos = $request->user()->tienePermiso('reportes.financieros');
        $datos = $indicadores->panel($conMontos);

        return [
            ...$datos,
            'conMontos' => $conMontos,
            'estados' => collect(EstadoSolicitud::cases())
                ->mapWithKeys(fn (EstadoSolicitud $e) => [$e->etiqueta() => (int) ($datos['solicitudes_por_estado'][$e->value] ?? 0)])->all(),
        ];
    }

    private function hoy(): string
    {
        return now(config('funeraria.zona_horaria_local'))->format('Y-m-d');
    }

    private function mes(Request $request): string
    {
        return $request->validate(['mes' => ['nullable', 'date_format:Y-m']])['mes'] ?? now(config('funeraria.zona_horaria_local'))->format('Y-m');
    }

    private function pdf(string $vista, array $datos, string $nombre): Response
    {
        $logo = 'data:image/png;base64,'.base64_encode((string) file_get_contents(public_path('img/logo.png')));

        return Pdf::loadView($vista, [...$datos, 'logo' => $logo])->setPaper('letter')->stream($nombre);
    }
}
