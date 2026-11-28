import { direccionParaMapa, enlaceLugar, enlaceRuta } from "../lib/mapas";

const parametros = (url: string) => new URL(url).searchParams;

describe("rutas en Google Maps", () => {
  it("lleva al destino desde la ubicación actual", () => {
    const p = parametros(enlaceRuta("Cementerio General de Temuco"));
    expect(p.get("destination")).toBe("Cementerio General de Temuco, Chile");
    expect(p.has("origin")).toBe(false);
    expect(p.get("travelmode")).toBe("driving");
  });

  it("traza el traslado entre dos lugares y no repite el país", () => {
    const p = parametros(
      enlaceRuta("Parque #2 & Sur, Temuco, Chile", "Sala Velatoria, Temuco"),
    );
    expect(p.get("origin")).toBe("Sala Velatoria, Temuco, Chile");
    expect(p.get("destination")).toBe("Parque #2 & Sur, Temuco, Chile");
  });

  it("busca por calle y número", () => {
    expect(
      direccionParaMapa(
        "Sala Velatoria Casa Matriz, Manuel Montt 1991, Población Santa Elena, Temuco",
      ),
    ).toBe("Manuel Montt 1991, Temuco");
    expect(
      direccionParaMapa(
        "Blanco Encalada #142, entre Lautaro y Miraflores, 4781096 Temuco",
      ),
    ).toBe("Blanco Encalada 142, 4781096 Temuco");
    expect(direccionParaMapa("Capilla, Sala 2, Av. Alemania 450")).toBe(
      "Av. Alemania 450, Temuco",
    );
    const p = parametros(enlaceLugar("Casa Matriz, Manuel Montt 1991"));
    expect(p.get("query")).toBe("Manuel Montt 1991, Temuco, Chile");
  });

  it("deja el nombre cuando no hay calle y número", () => {
    for (const lugar of [
      "Cementerio General de Temuco",
      "Domicilio particular",
      "Cementerio Parque Temuco, Patio 7",
      "Villa Los Ríos, casa 28, Temuco",
    ])
      expect(direccionParaMapa(lugar)).toBe(lugar);
  });
});
