import {
  aInputLocal,
  aLocal,
  capitalizar,
  desdeInputLocal,
  fecha,
  fechaHora,
  fechaLarga,
  hora,
  mesCorto,
  mesLargo,
  numero,
  pesos,
  pesosCortos,
  relativo,
} from "../lib/formato";

describe("fechas en hora de Chile", () => {
  it("interpreta como UTC lo que llega con y sin zona", () => {
    expect(fechaHora("2026-11-09 21:45:00")).toBe("09/11/2026 18:45");
    expect(fechaHora("2026-11-09T21:45:00Z")).toBe("09/11/2026 18:45");
    expect(hora("2026-11-09 03:05:00")).toBe("00:05");
    expect(aLocal(new Date("2026-11-09T12:00:00Z"))?.hour()).toBe(9);
  });

  it("no cambia de día una fecha sin hora", () => {
    expect(fecha("2026-11-09")).toBe("09/11/2026");
    expect(fecha("2026-11-09T01:00:00Z")).toBe("08/11/2026");
    expect(fechaLarga("2026-11-09 21:45:00")).toBe("lunes 09/11/2026, 18:45");
    expect(fechaLarga("2026-11-09 21:45:00", false)).toBe("lunes 09/11/2026");
  });

  it("muestra un guion cuando no hay valor", () => {
    for (const f of [fecha, fechaHora, hora, relativo]) {
      expect(f(null)).toBe("—");
    }
    expect(fechaLarga(undefined)).toBe("—");
    expect(aInputLocal(null)).toBe("");
    expect(aLocal("no es una fecha")).toBeNull();
  });

  it("convierte ida y vuelta el valor de un campo con fecha y hora", () => {
    expect(aInputLocal("2026-11-09T21:45:00Z")).toBe("2026-11-09T18:45");
    expect(desdeInputLocal("2026-11-09T18:45")).toBe("2026-11-09T21:45:00Z");
    expect(relativo("2020-01-01T00:00:00Z")).toMatch(/^hace /);
  });
});

describe("montos, meses y texto", () => {
  it("formatea pesos y números", () => {
    expect(pesos(1250000)).toBe("$1.250.000");
    expect(pesos(null)).toBe("$0");
    expect(numero("12500")).toBe("12.500");
  });

  it("abrevia los montos de los gráficos", () => {
    expect(pesosCortos(1_300_000)).toBe("$1,3 M");
    expect(pesosCortos(45_000)).toBe("$45 mil");
    expect(pesosCortos(500)).toBe("$500");
  });

  it("nombra los meses y capitaliza", () => {
    expect(mesCorto("2026-11")).toBe("nov 26");
    expect(mesLargo("2026-11")).toBe("Noviembre de 2026");
    expect(capitalizar("temuco")).toBe("Temuco");
    expect(capitalizar("")).toBe("");
  });
});
