import AddRoundedIcon from "@mui/icons-material/AddRounded";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState } from "react";
import { z } from "zod";
import { api, leerError } from "../../api/cliente";
import type { SolicitudDiasLibres } from "../../api/tipos";
import { useSesion } from "../../auth/Sesion";
import { P } from "../../auth/permisos";
import { Confirmar } from "../../components/Confirmar";
import { Encabezado } from "../../components/Encabezado";
import { FormularioDialogo } from "../../components/Formulario";
import { useAvisar } from "../../components/Notificador";
import { Seccion } from "../../components/Seccion";
import { DosLineas, Tabla, type Columna } from "../../components/Tabla";
import { ahoraLocal, fecha } from "../../lib/formato";

const ESTADOS = {
  pendiente: { etiqueta: "Pendiente", color: "warning" },
  aprobada: { etiqueta: "Aprobada", color: "success" },
  rechazada: { etiqueta: "Rechazada", color: "error" },
} as const;

const cuantos = (n: number) => (n === 1 ? "1 día" : `${n} días`);
/** Cada fecha en una sola línea: en el teléfono el período se corta solo entre ambas */
const entera = (f: string) => (
  <Box component="span" sx={{ whiteSpace: "nowrap" }}>
    {fecha(f)}
  </Box>
);
const periodo = (s: SolicitudDiasLibres) =>
  s.desde === s.hasta ? (
    entera(s.desde)
  ) : (
    <>
      {entera(s.desde)} al {entera(s.hasta)}
    </>
  );

const MAXIMO_DIAS = 30;

/** Días corridos entre dos fechas, contando ambas */
const diasEntre = (desde: string, hasta: string) =>
  dayjs(hasta).diff(dayjs(desde), "day") + 1;

const esquemaPedido = (hoy: string) =>
  z
    .object({
      desde: z
        .string()
        .min(1, "Indique la fecha")
        .refine((d) => d >= hoy, "La fecha no puede ser anterior a hoy"),
      hasta: z.string().min(1, "Indique la fecha"),
      motivo: z
        .string()
        .trim()
        .min(5, "Explique el motivo (mínimo 5 caracteres)")
        .max(250, "Máximo 250 caracteres"),
    })
    .refine((d) => d.hasta >= d.desde, {
      path: ["hasta"],
      message: "No puede ser anterior a la fecha inicial",
    })
    .refine((d) => diasEntre(d.desde, d.hasta) <= MAXIMO_DIAS, {
      path: ["hasta"],
      message: `Máximo ${MAXIMO_DIAS} días seguidos`,
    });

/** La aprobación va desde la fecha pedida hasta la misma final o una anterior */
const esquemaAprobacion = (desde: string, hasta: string) =>
  z.object({
    hasta: z
      .string()
      .min(1, "Indique la fecha")
      .refine(
        (h) => h >= desde && h <= hasta,
        `Elija una fecha entre el ${fecha(desde)} y el ${fecha(hasta)}`,
      ),
  });

/**
 * Días libres: el operario y el coordinador los piden desde y hasta una fecha, con
 * su motivo; el administrador aprueba todo o una parte, o rechaza explicando por qué
 */
export default function DiasLibres() {
  const { sesion, puede } = useSesion();
  const qc = useQueryClient();
  const avisar = useAvisar();
  const [pidiendo, setPidiendo] = useState(false);
  const [aprobar, setAprobar] = useState<SolicitudDiasLibres | null>(null);
  const [rechazar, setRechazar] = useState<SolicitudDiasLibres | null>(null);
  const [enviando, setEnviando] = useState(false);
  const solicitar = puede(P.diasLibresSolicitar);
  const evaluar = puede(P.diasLibresEvaluar);
  const hoy = ahoraLocal().format("YYYY-MM-DD");

  const { data, isFetching } = useQuery({
    queryKey: ["dias-libres"],
    queryFn: async () =>
      (await api.get<SolicitudDiasLibres[]>("/dias-libres")).data,
    refetchInterval: 60_000,
  });
  const refrescar = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["dias-libres"] }),
      qc.invalidateQueries({ queryKey: ["ausencias"] }),
    ]);

  const columnas = (conPersona: boolean): Columna<SolicitudDiasLibres>[] => [
    ...(conPersona
      ? [
          {
            id: "persona",
            titulo: "Persona",
            render: (s: SolicitudDiasLibres) => s.usuario?.nombre,
          },
        ]
      : []),
    {
      id: "fechas",
      titulo: "Fechas",
      render: (s) => (
        <DosLineas
          principal={periodo(s)}
          secundaria={
            s.dias_aprobados === null
              ? `Pide ${cuantos(s.dias)}`
              : `Aprobados ${s.dias_aprobados} de ${s.dias}`
          }
        />
      ),
    },
    {
      id: "motivo",
      titulo: "Motivo",
      render: (s) =>
        s.motivo_rechazo ? (
          <>
            <Typography variant="body2">{s.motivo}</Typography>
            <Typography variant="body2" color="error">
              Motivo del rechazo: {s.motivo_rechazo}
            </Typography>
          </>
        ) : (
          s.motivo
        ),
    },
    {
      id: "estado",
      titulo: "Estado",
      render: (s) => (
        <Chip
          size="small"
          variant="outlined"
          color={ESTADOS[s.estado].color}
          label={ESTADOS[s.estado].etiqueta}
        />
      ),
    },
  ];

  const pendientes = data?.filter((s) => s.estado === "pendiente");

  return (
    <>
      <Encabezado
        titulo="Días libres"
        descripcion={
          evaluar
            ? "Solicitudes del personal. Al aprobar se registra la ausencia y la persona no puede asignarse a servicios en esas fechas."
            : "Pida días libres indicando el motivo. La administración le responderá por los avisos del sistema."
        }
        acciones={
          solicitar && (
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => setPidiendo(true)}
            >
              Pedir días libres
            </Button>
          )
        }
      />
      <Stack spacing={3}>
        {evaluar && (
          <Seccion titulo="Por resolver" sinRelleno>
            <Tabla
              filas={pendientes}
              clave={(s) => s.id}
              cargando={isFetching}
              vacio="No hay solicitudes pendientes."
              columnas={[
                ...columnas(true).filter((c) => c.id !== "estado"),
                {
                  id: "acciones",
                  titulo: "",
                  alinear: "right",
                  render: (s) =>
                    s.usuario_id === sesion?.id ? (
                      <Chip
                        size="small"
                        label="La resuelve otro administrador"
                      />
                    ) : (
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => setAprobar(s)}
                        >
                          Aprobar
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          onClick={() => setRechazar(s)}
                        >
                          Rechazar
                        </Button>
                      </Stack>
                    ),
                },
              ]}
            />
          </Seccion>
        )}
        <Seccion titulo={evaluar ? "Resueltas" : "Mis solicitudes"} sinRelleno>
          <Tabla
            filas={
              evaluar ? data?.filter((s) => s.estado !== "pendiente") : data
            }
            clave={(s) => s.id}
            cargando={isFetching}
            vacio={
              evaluar
                ? "Todavía no se ha resuelto ninguna solicitud."
                : "Todavía no ha pedido días libres."
            }
            columnas={columnas(evaluar)}
          />
        </Seccion>
      </Stack>

      <FormularioDialogo
        abierto={pidiendo}
        titulo="Pedir días libres"
        descripcion="Se cuentan días corridos, incluyendo el primero y el último."
        esquema={esquemaPedido(hoy)}
        campos={[
          { nombre: "desde", etiqueta: "Desde", tipo: "fecha", ancho: "medio" },
          {
            nombre: "hasta",
            etiqueta: "Hasta",
            tipo: "fecha",
            ancho: "medio",
            ayuda: (v) =>
              v.desde && v.hasta && v.hasta >= v.desde
                ? `En total: ${cuantos(diasEntre(v.desde, v.hasta))}`
                : "Último día libre",
          },
          { nombre: "motivo", etiqueta: "Motivo", tipo: "area" },
        ]}
        valoresIniciales={{ desde: hoy, hasta: hoy, motivo: "" }}
        textoGuardar="Enviar solicitud"
        alCerrar={() => setPidiendo(false)}
        alGuardar={async (d) => {
          await api.post("/dias-libres", d);
          await refrescar();
          avisar("Solicitud enviada a la administración");
          setPidiendo(false);
        }}
      />
      <FormularioDialogo
        abierto={!!aprobar}
        titulo="Aprobar días libres"
        descripcion={
          aprobar &&
          `${aprobar.usuario?.nombre} pide ${cuantos(aprobar.dias)}, del ${fecha(aprobar.desde)} al ${fecha(aprobar.hasta)}. Motivo: ${aprobar.motivo}`
        }
        esquema={esquemaAprobacion(
          aprobar?.desde ?? hoy,
          aprobar?.hasta ?? hoy,
        )}
        campos={[
          {
            nombre: "hasta",
            etiqueta: "Aprobar hasta",
            tipo: "fecha",
            ayuda: (v) =>
              aprobar && v.hasta >= aprobar.desde && v.hasta <= aprobar.hasta
                ? `Aprueba ${diasEntre(aprobar.desde, v.hasta)} de ${cuantos(aprobar.dias)}. Para aprobar solo una parte, elija una fecha anterior.`
                : "Entre el primer y el último día pedidos",
          },
        ]}
        valoresIniciales={{ hasta: aprobar?.hasta }}
        textoGuardar="Aprobar"
        alCerrar={() => setAprobar(null)}
        alGuardar={async (d) => {
          await api.post(`/dias-libres/${aprobar!.id}/aprobar`, d);
          await refrescar();
          avisar("Días libres aprobados");
          setAprobar(null);
        }}
      />
      <Confirmar
        abierto={!!rechazar}
        titulo="Rechazar solicitud"
        mensaje={`${rechazar?.usuario?.nombre ?? "La persona"} recibirá un aviso con el motivo.`}
        textoConfirmar="Rechazar"
        peligro
        pedirMotivo={{ etiqueta: "Motivo del rechazo" }}
        cargando={enviando}
        alCerrar={() => setRechazar(null)}
        alConfirmar={async (motivo) => {
          setEnviando(true);
          try {
            await api.post(`/dias-libres/${rechazar!.id}/rechazar`, { motivo });
            avisar("Solicitud rechazada");
          } catch (e) {
            avisar(leerError(e).mensaje, "error");
          }
          await refrescar();
          setEnviando(false);
          setRechazar(null);
        }}
      />
    </>
  );
}
