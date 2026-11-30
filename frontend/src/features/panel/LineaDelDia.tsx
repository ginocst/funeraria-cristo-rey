import { Box, Stack, Tooltip, Typography } from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import type { ServicioDelDia } from "../../api/tipos";
import { colores } from "../../app/tema";
import { ahoraLocal, aLocal, hora } from "../../lib/formato";

const HORAS = 24;
/** En pantallas angostas la línea no se comprime más que esto: se recorre deslizando */
const ANCHO_MINIMO = 620;

/** En el teléfono los textos quedan fijos a la vista mientras la línea se desliza */
const textoFijo = {
  position: { xs: "sticky", md: "static" },
  left: 0,
  width: { xs: "100cqw", md: "auto" },
} as const;

/** Posición de un instante dentro del día, de 00:00 a 24:00 horas */
function posicion(valor: string, base: ReturnType<typeof ahoraLocal>) {
  const horas = aLocal(valor)!.diff(base, "minute") / 60;
  return Math.min(100, Math.max(0, (horas / HORAS) * 100));
}

function estadoActual(s: ServicioDelDia, ahora: ReturnType<typeof ahoraLocal>) {
  const vel = aLocal(s.velatorio_inicio)!;
  const tras = aLocal(s.traslado_at)!;
  const pres = aLocal(s.presentacion)!;
  const fin = aLocal(s.fin)!;
  if (ahora.isBefore(vel))
    return {
      texto: `Velatorio desde las ${hora(s.velatorio_inicio)} en ${s.lugar_velatorio}.`,
      enCurso: false,
    };
  if (ahora.isBefore(pres))
    return {
      texto: `Se está velando en ${s.lugar_velatorio}. Traslado a las ${hora(s.traslado_at)} hacia ${s.lugar_sepultura}.`,
      enCurso: true,
    };
  if (ahora.isBefore(tras))
    return {
      texto: `El equipo se presenta para el traslado de las ${hora(s.traslado_at)} (${s.vehiculo ?? "vehículo por confirmar"}).`,
      enCurso: true,
    };
  if (ahora.isBefore(fin))
    return { texto: `En traslado hacia ${s.lugar_sepultura}.`, enCurso: true };
  return {
    texto: `Servicio terminado. Sepultación en ${s.lugar_sepultura}.`,
    enCurso: false,
  };
}

/**
 * Línea de tiempo de los servicios de hoy
 */
export function LineaDelDia({ servicios }: { servicios: ServicioDelDia[] }) {
  const [ahora, setAhora] = useState(ahoraLocal());
  useEffect(() => {
    const t = setInterval(() => setAhora(ahoraLocal()), 60_000);
    return () => clearInterval(t);
  }, []);
  const base = ahora.startOf("day");
  const pAhora = posicion(ahora.toISOString(), base);
  const marcas = Array.from({ length: HORAS / 3 + 1 }, (_, i) => i * 3);

  // Si hay que deslizar, se abre mostrando la hora actual
  const deslizador = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const caja = deslizador.current;
    if (!caja) return;
    const horas = ahoraLocal().diff(ahoraLocal().startOf("day"), "minute") / 60;
    caja.scrollLeft = (caja.scrollWidth * horas) / HORAS - caja.clientWidth / 2;
  }, [servicios.length]);

  if (!servicios.length) {
    return (
      <Typography color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
        No hay velatorios ni traslados programados para hoy.
      </Typography>
    );
  }

  return (
    <Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: { xs: "block", sm: "none" }, mb: 1 }}
      >
        Deslice hacia los lados para ver todo el día.
      </Typography>
      <Box
        ref={deslizador}
        data-desliza
        tabIndex={0}
        role="region"
        aria-label="Línea de tiempo de hoy"
        sx={{ overflowX: "auto", containerType: "inline-size", pb: 0.5 }}
      >
        <Box sx={{ minWidth: { xs: ANCHO_MINIMO, md: 0 } }}>
          {/* Escala de horas */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "220px 1fr" },
              columnGap: 2,
            }}
          >
            <Box sx={{ display: { xs: "none", md: "block" } }} />
            <Box
              sx={{
                position: "relative",
                height: 20,
                mb: 0.5,
                containerType: "inline-size",
              }}
            >
              {marcas.map((h) => (
                <Typography
                  key={h}
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    position: "absolute",
                    left: `${(h / HORAS) * 100}%`,
                    // Si la línea es corta, las horas van cada seis para que no se junten
                    "@container (max-width: 520px)": {
                      display: h % 6 ? "none" : "block",
                    },
                    transform:
                      h === HORAS
                        ? "translateX(-100%)"
                        : h === 0
                          ? "none"
                          : "translateX(-50%)",
                  }}
                >
                  {String(h).padStart(2, "0")}:00
                </Typography>
              ))}
            </Box>
          </Box>

          <Stack spacing={2.25}>
            {servicios.map((s) => {
              const desdeAyer = aLocal(s.velatorio_inicio)!.isBefore(base);
              const pVel = posicion(s.velatorio_inicio, base);
              const pPres = posicion(s.presentacion, base);
              const pTras = posicion(s.traslado_at, base);
              const pFin = posicion(s.fin, base);
              const estado = estadoActual(s, ahora);
              return (
                <Box
                  key={s.id}
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", md: "220px 1fr" },
                    columnGap: 2,
                    rowGap: 0.75,
                    alignItems: "center",
                  }}
                >
                  <Box sx={{ minWidth: 0, ...textoFijo }}>
                    <Typography
                      component={RouterLink}
                      to={`/solicitudes/${s.id}`}
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        color: "text.primary",
                        textDecoration: "none",
                        "&:hover": { color: "primary.main" },
                        display: "block",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {s.difunto}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {s.codigo}
                    </Typography>
                  </Box>
                  <Box>
                    <Box
                      sx={{
                        position: "relative",
                        height: 26,
                        borderRadius: 1,
                        bgcolor: "#F1EEF0",
                        backgroundImage: `repeating-linear-gradient(90deg, transparent 0 calc(${100 / (HORAS / 3)}% - 1px), ${colores.linea} calc(${100 / (HORAS / 3)}% - 1px) calc(${100 / (HORAS / 3)}%))`,
                      }}
                    >
                      {/* Lo que cae fuera de hoy no se dibuja */}
                      {pVel < 100 && pPres > 0 && (
                        <Tooltip
                          title={`Velatorio en ${s.lugar_velatorio}${desdeAyer ? " (comenzó ayer)" : ""}`}
                        >
                          <Box
                            role="img"
                            sx={{
                              position: "absolute",
                              top: 5,
                              bottom: 5,
                              left: `${pVel}%`,
                              width: `${Math.max(pPres - pVel, 0.5)}%`,
                              bgcolor: colores.rosaCeniza,
                              borderRadius: desdeAyer ? "0 4px 4px 0" : 1,
                            }}
                          />
                        </Tooltip>
                      )}
                      {pPres < 100 && pFin > 0 && (
                        <Tooltip
                          title={`Traslado a las ${hora(s.traslado_at)}: equipo desde las ${hora(s.presentacion)} hasta las ${hora(s.fin)} aprox.`}
                        >
                          <Box
                            role="img"
                            sx={{
                              position: "absolute",
                              top: 2,
                              bottom: 2,
                              left: `${pPres}%`,
                              width: `${Math.max(pFin - pPres, 0.8)}%`,
                              bgcolor: colores.vino,
                              borderRadius: 1,
                              boxShadow: "0 0 0 2px #fff",
                            }}
                          >
                            <Box
                              sx={{
                                position: "absolute",
                                top: 3,
                                bottom: 3,
                                left: `${((pTras - pPres) / Math.max(pFin - pPres, 0.8)) * 100}%`,
                                width: 2,
                                bgcolor: "#fff",
                                opacity: 0.85,
                              }}
                            />
                          </Box>
                        </Tooltip>
                      )}
                      <Box
                        aria-hidden
                        sx={{
                          position: "absolute",
                          top: -4,
                          bottom: -4,
                          left: `${pAhora}%`,
                          width: 2,
                          bgcolor: colores.serie2,
                          borderRadius: 1,
                        }}
                      />
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{
                        mt: 0.75,
                        color: estado.enCurso
                          ? "text.primary"
                          : "text.secondary",
                        ...textoFijo,
                      }}
                    >
                      {estado.enCurso && (
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 7,
                            height: 7,
                            borderRadius: "50%",
                            bgcolor: colores.serie2,
                            mr: 1,
                            verticalAlign: "middle",
                          }}
                        />
                      )}
                      {estado.texto}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Stack>
        </Box>
      </Box>

      <Stack
        direction="row"
        spacing={2.5}
        sx={{ mt: 2.5, flexWrap: "wrap", gap: 1, color: "text.secondary" }}
      >
        <Leyenda color={colores.rosaCeniza} texto="Velatorio" />
        <Leyenda color={colores.vino} texto="Vehículo y equipo comprometidos" />
        <Leyenda
          color={colores.serie2}
          texto={`Ahora, ${ahora.format("HH:mm")}`}
          linea
        />
      </Stack>
    </Box>
  );
}

function Leyenda({
  color,
  texto,
  linea,
}: {
  color: string;
  texto: string;
  linea?: boolean;
}) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
      <Box
        sx={{
          width: linea ? 3 : 14,
          height: linea ? 14 : 10,
          bgcolor: color,
          borderRadius: 0.5,
        }}
      />
      <Typography variant="caption">{texto}</Typography>
    </Stack>
  );
}
