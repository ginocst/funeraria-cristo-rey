import { Button, Stack } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { api, leerError } from "../../api/cliente";
import type { CompraPendiente } from "../../api/tipos";
import { Confirmar } from "../../components/Confirmar";
import { FormularioDialogo } from "../../components/Formulario";
import { useAvisar } from "../../components/Notificador";
import { Seccion } from "../../components/Seccion";
import { DosLineas, Tabla } from "../../components/Tabla";
import { fechaHora, pesos } from "../../lib/formato";
import { AnularCompra } from "./AnularCompra";
import { useRefrescarCompras } from "./refrescar";

const esquema = z.object({
  costo_unitario: z
    .number({ message: "Indique el costo por unidad" })
    .int("Sin decimales")
    .min(1, "Debe ser mayor que cero")
    .max(100_000_000, "Máximo $100.000.000"),
  sucursal_id: z.number({ message: "Seleccione la sucursal" }),
});

const unidades = (n: number) => (n === 1 ? "1 unidad" : `${n} unidades`);

/**
 * Ingresos de mercadería que esperan al administrador: puede corregir el costo
 * que anotó quien recibió y, al validarlo, se registra el gasto
 */
export function ComprasPendientes({
  sucursales,
}: {
  sucursales: { valor: number; etiqueta: string }[];
}) {
  const avisar = useAvisar();
  const [validar, setValidar] = useState<CompraPendiente | null>(null);
  const [descartar, setDescartar] = useState<CompraPendiente | null>(null);
  const [anular, setAnular] = useState<CompraPendiente | null>(null);
  const [enviando, setEnviando] = useState(false);

  const { data, isFetching } = useQuery({
    queryKey: ["compras-pendientes"],
    queryFn: async () =>
      (await api.get<CompraPendiente[]>("/compras-pendientes")).data,
    refetchInterval: 60_000,
  });
  const refrescar = useRefrescarCompras();

  return (
    <>
      <Seccion titulo="Compras por validar" sinRelleno>
        <Tabla
          filas={data}
          clave={(c) => c.id}
          cargando={isFetching}
          densa
          vacio="No hay ingresos de mercadería esperando validación."
          columnas={[
            {
              id: "fecha",
              titulo: "Recibido",
              ocultarEnMovil: true,
              render: (c) => (
                <DosLineas
                  principal={fechaHora(c.created_at)}
                  secundaria={c.recibido_por ?? undefined}
                />
              ),
            },
            {
              id: "producto",
              titulo: "Producto",
              render: (c) => (
                <DosLineas
                  principal={`${c.cantidad} × ${c.producto}`}
                  secundaria={[c.codigo, c.documento, c.proveedor]
                    .filter(Boolean)
                    .join(", ")}
                />
              ),
            },
            {
              id: "costo",
              titulo: "Costo informado",
              alinear: "right",
              render: (c) =>
                c.costo_informado === null ? (
                  "Sin informar"
                ) : (
                  <DosLineas
                    principal={`${pesos(c.costo_informado)} c/u`}
                    secundaria={`Total ${pesos(c.costo_informado * c.cantidad)}`}
                  />
                ),
            },
            {
              id: "acciones",
              titulo: "",
              alinear: "right",
              render: (c) => (
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  sx={{ justifyContent: "flex-end" }}
                >
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => setValidar(c)}
                  >
                    Validar
                  </Button>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setDescartar(c)}
                  >
                    No es gasto
                  </Button>
                  <Button
                    size="small"
                    color="error"
                    onClick={() => setAnular(c)}
                  >
                    Anular ingreso
                  </Button>
                </Stack>
              ),
            },
          ]}
        />
      </Seccion>

      <FormularioDialogo
        abierto={!!validar}
        titulo="Validar compra"
        descripcion={
          validar &&
          `${validar.recibido_por ?? "Alguien"} ingresó ${validar.cantidad} × ${validar.producto}. ` +
            (validar.costo_unitario !== null
              ? `Se había validado en ${pesos(validar.costo_unitario)} por unidad; indique el valor correcto.`
              : validar.costo_informado === null
                ? "No informó el costo."
                : `Informó ${pesos(validar.costo_informado)} por unidad; corríjalo si no coincide con la factura.`) +
            (validar.observacion ? ` Observación: ${validar.observacion}` : "")
        }
        esquema={esquema}
        campos={[
          {
            nombre: "costo_unitario",
            etiqueta: "Costo por unidad",
            tipo: "pesos",
            ancho: "medio",
            ayuda: validar
              ? `El gasto será este valor por ${unidades(validar.cantidad)}.`
              : undefined,
          },
          {
            nombre: "sucursal_id",
            etiqueta: "Sucursal",
            tipo: "seleccion",
            ancho: "medio",
            opciones: sucursales,
          },
        ]}
        valoresIniciales={{
          costo_unitario:
            validar?.costo_unitario ?? validar?.costo_informado ?? undefined,
          sucursal_id: validar?.sucursal_id ?? sucursales[0]?.valor,
        }}
        textoGuardar="Validar y registrar gasto"
        alCerrar={() => setValidar(null)}
        alGuardar={async (d) => {
          await api.post(`/compras-pendientes/${validar!.id}/validar`, d);
          await refrescar();
          avisar(
            `Gasto registrado por ${pesos(d.costo_unitario * validar!.cantidad)}`,
          );
          setValidar(null);
        }}
      />
      <AnularCompra
        compra={
          anular && {
            id: anular.id,
            resumen: `${anular.cantidad} × ${anular.producto}`,
            conGasto: false,
          }
        }
        alCerrar={() => setAnular(null)}
      />
      <Confirmar
        abierto={!!descartar}
        titulo="Este ingreso no es un gasto"
        mensaje="Las unidades se mantienen en el inventario, pero no se registrará ningún gasto (por ejemplo, una devolución o una donación recibida)."
        textoConfirmar="Descartar"
        peligro
        pedirMotivo={{ etiqueta: "Motivo" }}
        cargando={enviando}
        alCerrar={() => setDescartar(null)}
        alConfirmar={async (motivo) => {
          setEnviando(true);
          try {
            await api.post(`/compras-pendientes/${descartar!.id}/descartar`, {
              motivo,
            });
            avisar("Ingreso descartado");
          } catch (e) {
            avisar(leerError(e).mensaje, "error");
          }
          await refrescar();
          setEnviando(false);
          setDescartar(null);
        }}
      />
    </>
  );
}
