import { useQueryClient } from "@tanstack/react-query";

/** Una compra cambia los gastos, el stock y las cifras del panel y del reporte */
export function useRefrescarCompras() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [
        "compras-pendientes",
        "gastos",
        "productos",
        "movimientos",
        "panel",
        "reporte",
      ].map((k) => qc.invalidateQueries({ queryKey: [k] })),
    );
}
