import { z } from "zod";
import { api } from "../../api/cliente";
import { FormularioDialogo } from "../../components/Formulario";
import { useAvisar } from "../../components/Notificador";
import { useRefrescarCompras } from "./refrescar";

const esquema = z.object({
  accion: z.enum(["reabrir", "anular"], { message: "Elija una opción" }),
  motivo: z
    .string()
    .trim()
    .min(5, "Explique el motivo (mínimo 5 caracteres)")
    .max(250, "Máximo 250 caracteres"),
});

type Compra = { id: number; resumen: string; conGasto: boolean };

/**
 * Deshace un error en un ingreso de mercadería. Con el gasto ya registrado se puede
 * corregir solo el costo; si lo que está mal es el ingreso, salen las unidades
 */
export function AnularCompra({
  compra,
  alCerrar,
}: {
  compra: Compra | null;
  alCerrar: () => void;
}) {
  const avisar = useAvisar();
  const refrescar = useRefrescarCompras();

  return (
    <FormularioDialogo
      abierto={!!compra}
      titulo={compra?.conGasto ? "Anular compra" : "Anular ingreso"}
      descripcion={
        compra &&
        (compra.conGasto
          ? `${compra.resumen}. El gasto dejará de contar en el panel y en el reporte.`
          : `${compra.resumen}. Las unidades saldrán del inventario. Si llegó una cantidad distinta, vuelva a ingresarla.`)
      }
      esquema={esquema}
      campos={[
        ...(compra?.conGasto
          ? [
              {
                nombre: "accion" as const,
                etiqueta: "Qué estuvo mal",
                tipo: "seleccion" as const,
                opciones: [
                  {
                    valor: "reabrir",
                    etiqueta: "El costo: volver a validarlo",
                  },
                  {
                    valor: "anular",
                    etiqueta: "El ingreso: retirar las unidades",
                  },
                ],
              },
            ]
          : []),
        { nombre: "motivo", etiqueta: "Motivo", tipo: "area" },
      ]}
      valoresIniciales={{
        accion: compra?.conGasto ? undefined : "anular",
        motivo: "",
      }}
      textoGuardar="Anular"
      alCerrar={alCerrar}
      alGuardar={async ({ accion, motivo }) => {
        await api.post(`/compras/${compra!.id}/${accion}`, { motivo });
        await refrescar();
        avisar(
          accion === "reabrir"
            ? "Gasto anulado. La compra volvió a «por validar»"
            : "Ingreso anulado y unidades retiradas del inventario",
        );
        alCerrar();
      }}
    />
  );
}
