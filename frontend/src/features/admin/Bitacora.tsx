import {
  Box,
  Collapse,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Pagina } from "../../api/cliente";
import type { Auditoria, Sucursal } from "../../api/tipos";
import { Encabezado } from "../../components/Encabezado";
import { Seccion } from "../../components/Seccion";
import { DosLineas, Tabla } from "../../components/Tabla";
import { fechaHora } from "../../lib/formato";
import { filasDetalle } from "./detalleBitacora";

const ACCIONES: Record<string, string> = {
  crear: "Creó",
  editar: "Editó",
  modificar: "Modificó",
  eliminar: "Eliminó",
  aceptar: "Aceptó",
  observar: "Observó",
  no_aplica: "Marcó no aplica",
  cancelar: "Canceló",
  ejecutar: "Marcó ejecutada",
  imprimir_orden: "Imprimió la orden de servicio",
  registrar_pago: "Registró pago",
  anular_pago: "Anuló pago",
  pactar_cuotas: "Pactó cuotas",
  inicio_sesion: "Inició sesión",
  cierre_sesion: "Cerró sesión",
  inicio_sesion_fallido: "Intento de acceso fallido",
  bloqueo_por_intentos: "Bloqueo por intentos",
  ajuste_stock: "Ajustó stock",
  ingreso_mercaderia: "Ingresó mercadería",
  foto_producto: "Cambió foto",
  quitar_foto_producto: "Quitó foto",
  merma_stock: "Registró merma",
  asociar_proveedor: "Asoció proveedor",
  desasociar_proveedor: "Desasoció proveedor",
  subir_documento: "Subió documento",
  ver_documento: "Vio documento",
  otorgar_suplencia: "Otorgó suplencia",
  revocar_suplencia: "Revocó suplencia",
  restablecer_mfa: "Restableció la verificación en dos pasos",
  editar_parametros: "Cambió parámetros",
  reporte_mensual_pdf: "Generó el reporte en PDF",
  reporte_mensual_excel: "Generó el reporte en Excel",
  panel_pdf: "Generó el panel en PDF",
  panel_excel: "Generó el panel en Excel",
  cambiar_estado_sala: "Cambió el estado de una sala",
  reporte_donaciones_pdf: "Generó donaciones en PDF",
  reporte_donaciones_excel: "Generó donaciones en Excel",
  solicitar_dias_libres: "Pidió días libres",
  aprobar_dias_libres: "Aprobó días libres",
  rechazar_dias_libres: "Rechazó días libres",
  validar_compra: "Validó una compra",
  descartar_compra: "Descartó una compra",
  reabrir_compra: "Reabrió una compra",
  anular_ingreso: "Anuló un ingreso de mercadería",
  reporte_gastos_pdf: "Generó los gastos en PDF",
  reporte_gastos_excel: "Generó los gastos en Excel",
  reporte_stock_pdf: "Generó el stock en PDF",
  reporte_stock_excel: "Generó el stock en Excel",
};

/** Nombre de cada tipo de registro */
const REGISTROS: Record<string, string> = {
  solicitudes: "Solicitudes",
  pagos: "Pagos",
  expedientes: "Expedientes",
  actividades: "Actividades",
  clientes: "Clientes",
  convenios: "Convenios",
  productos: "Productos",
  proveedores: "Proveedores",
  vehiculos: "Vehículos",
  ausencias: "Ausencias",
  dias_libres: "Días libres",
  donaciones: "Donaciones",
  organizaciones: "Organizaciones",
  categorias_organizacion: "Categorías de organización",
  salas_velatorias: "Salas velatorias",
  gastos: "Gastos",
  compras_mercaderia: "Compras de mercadería",
  sucursales: "Sucursales",
  medios_pago: "Medios de pago",
  usuarios: "Usuarios",
  archivos: "Documentos",
  parametros: "Parámetros",
  reportes: "Reportes",
};

function Cambios({ a }: { a: Auditoria }) {
  const sucursales = useQuery({
    queryKey: ["sucursales", "todas"],
    queryFn: async () =>
      (
        await api.get<Pagina<Sucursal>>("/sucursales", {
          params: { por_pagina: 50 },
        })
      ).data.data,
  });
  const filas = filasDetalle(a.antes, a.despues, {
    sucursal_id: Object.fromEntries(
      (sucursales.data ?? []).map((s) => [s.id, s.nombre]),
    ),
  });
  const comparacion = !!a.antes && !!a.despues;
  if (!filas.length)
    return comparacion ? (
      <Typography variant="body2" color="text.secondary">
        Sin cambios visibles en los datos.
      </Typography>
    ) : null;
  return (
    <Table size="small" aria-label="Detalle de la acción">
      <TableHead>
        <TableRow>
          <TableCell>Dato</TableCell>
          {comparacion && <TableCell>Antes</TableCell>}
          <TableCell>
            {comparacion ? "Después" : a.despues ? "Valor" : "Valor eliminado"}
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {filas.map((f) => (
          <TableRow key={f.campo}>
            <TableCell sx={{ color: "text.secondary" }}>{f.campo}</TableCell>
            {comparacion && <TableCell>{f.antes}</TableCell>}
            <TableCell sx={{ whiteSpace: "pre-line" }}>{f.despues}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Detalle({ a }: { a: Auditoria }) {
  const [abierto, setAbierto] = useState(false);
  if (!a.antes && !a.despues && !a.motivo) return null;
  return (
    <Box>
      <IconButton
        size="small"
        onClick={() => setAbierto(!abierto)}
        aria-label="Ver detalle"
        aria-expanded={abierto}
        sx={{ transform: abierto ? "rotate(180deg)" : undefined }}
      >
        <ExpandMoreRoundedIcon fontSize="small" />
      </IconButton>
      <Collapse in={abierto} unmountOnExit>
        <Box
          sx={{
            mt: 1,
            p: 1.5,
            bgcolor: "background.default",
            borderRadius: 1.5,
            maxWidth: 520,
          }}
        >
          {a.motivo && (
            <Typography variant="body2" sx={{ mb: 1 }}>
              <strong>Motivo:</strong> {a.motivo}
            </Typography>
          )}
          <Cambios a={a} />
        </Box>
      </Collapse>
    </Box>
  );
}

/** Bitácora inmutable: quién hizo qué, cuándo y desde dónde (no se puede editar ni borrar) */
export default function Bitacora() {
  const [pagina, setPagina] = useState(1);
  const [accion, setAccion] = useState("");
  const [entidad, setEntidad] = useState("");
  const { data, isFetching } = useQuery({
    queryKey: ["auditorias", { pagina, accion, entidad }],
    queryFn: async () =>
      (
        await api.get<Pagina<Auditoria>>("/auditorias", {
          params: {
            page: pagina,
            accion: accion || undefined,
            entidad: entidad || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <Encabezado
        titulo="Bitácora"
        descripcion="Registro de las acciones relevantes. Nadie, ni siquiera el administrador, puede modificarlo o borrarlo."
      />
      <Seccion sinRelleno>
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ p: 2, flexWrap: "wrap", gap: 1.5 }}
        >
          <TextField
            select
            label="Acción"
            value={accion}
            onChange={(e) => {
              setAccion(e.target.value);
              setPagina(1);
            }}
            sx={{ width: 240 }}
          >
            <MenuItem value="">Todas</MenuItem>
            {Object.entries(ACCIONES).map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Registro"
            value={entidad}
            onChange={(e) => {
              setEntidad(e.target.value);
              setPagina(1);
            }}
            sx={{ width: 200 }}
          >
            <MenuItem value="">Todos</MenuItem>
            {Object.entries(REGISTROS).map(([k, v]) => (
              <MenuItem key={k} value={k}>
                {v}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <Tabla
          filas={data?.data}
          clave={(a) => a.id}
          cargando={isFetching}
          densa
          paginacion={
            data
              ? {
                  pagina,
                  total: data.total,
                  porPagina: data.per_page,
                  alCambiar: setPagina,
                }
              : undefined
          }
          columnas={[
            { id: "f", titulo: "Fecha", render: (a) => fechaHora(a.fecha_utc) },
            {
              id: "u",
              titulo: "Usuario",
              render: (a) => (
                <DosLineas
                  principal={a.usuario ?? "Sin sesión"}
                  secundaria={a.ip ?? undefined}
                />
              ),
            },
            {
              id: "a",
              titulo: "Acción",
              render: (a) => (
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {ACCIONES[a.accion] ?? a.accion}
                </Typography>
              ),
            },
            {
              id: "e",
              titulo: "Registro",
              render: (a) =>
                `${REGISTROS[a.entidad] ?? a.entidad}${a.entidad_id ? ` #${a.entidad_id}` : ""}`,
            },
            { id: "d", titulo: "Detalle", render: (a) => <Detalle a={a} /> },
          ]}
        />
      </Seccion>
    </>
  );
}
