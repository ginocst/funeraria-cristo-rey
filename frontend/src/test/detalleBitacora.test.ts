import { filasDetalle } from "../features/admin/detalleBitacora";

describe("detalle de la bitácora", () => {
  it("muestra en palabras solo lo que cambió", () => {
    const antes = {
      id: 5,
      estado: "en_revision",
      valor_servicio: 1390000,
      lugar_sepultura: "Cementerio General",
      updated_at: "2026-11-27T10:00:00.000000Z",
    };
    const despues = {
      ...antes,
      estado: "aceptada",
      valor_servicio: 1450000,
      updated_at: "2026-11-28T10:00:00.000000Z",
    };
    const filas = filasDetalle(antes, despues);
    expect(filas.map((f) => f.campo)).toEqual(["Estado", "Valor del servicio"]);
    expect(filas[0]).toMatchObject({
      antes: "En revisión",
      despues: "Aceptada",
    });
    expect(filas[1].despues).toMatch(/1\.450\.000/);
  });

  it("al registrar oculta los códigos internos y da formato a fechas y opciones", () => {
    const filas = filasDetalle(null, {
      id: 1,
      sucursal_id: 2,
      desde: "2026-12-18",
      fecha_fallecimiento: "2026-11-27T00:00:00.000000Z",
      traslado_at: "2026-11-30T20:45:00Z",
      infantil: false,
      comentario: null,
    });
    expect(filas).toEqual([
      { campo: "Desde", despues: "18/12/2026" },
      { campo: "Fecha de fallecimiento", despues: "27/11/2026" },
      { campo: "Traslado", despues: "30/11/2026 17:45" },
      { campo: "Modelo infantil", despues: "No" },
    ]);
  });

  it("al validar una compra muestra el costo informado y el validado", () => {
    const filas = filasDetalle(
      { costo_informado: 515000 },
      { costo_unitario: 500000, monto: 1000000, gasto_id: 104 },
    );
    expect(filas.map((f) => f.campo)).toEqual(["Costo por unidad", "Monto"]);
    expect(filas[0].antes).toMatch(/515\.000/);
    expect(filas[0].despues).toMatch(/500\.000/);
  });

  it("usa el nombre del registro cuando se conoce", () => {
    expect(
      filasDetalle(
        { sucursal_id: 1 },
        { sucursal_id: 2 },
        { sucursal_id: { 1: "Centro", 2: "Casa Matriz" } },
      ),
    ).toEqual([{ campo: "Sucursal", antes: "Centro", despues: "Casa Matriz" }]);
  });

  it("indica el cambio de una referencia y no repite lo que sigue igual", () => {
    expect(filasDetalle({ proveedor_id: 1 }, { proveedor_id: null })).toEqual([
      { campo: "Proveedor", antes: "N.º 1", despues: "—" },
    ]);
    expect(
      filasDetalle({ abono_minimo_pct: "50" }, { abono_minimo_pct: 50 }),
    ).toEqual([]);
  });
});
