/**
 * Enlaces de Google Maps. En el teléfono abren la aplicación.
 * No se incrusta un mapa para no cargar terceros en la página.
 */

/** Un tramo con calle y número termina en cifras: «Manuel Montt #1991» */
const CALLE_Y_NUMERO = /\p{L}.*\s#?\d+$/u;
/** Tramos que también terminan en número pero no son una calle */
const NO_ES_CALLE =
  /^(sala|capilla|patio|nicho|pabell[oó]n|sector|sepultura|bloque|departamento|depto|piso|oficina|local|casa)\b/i;
/** Referencias que van después de la dirección y pueden confundir la búsqueda */
const REFERENCIA = /^(población|pobl\.?|sector|entre)\s/i;

/**
 * Si el lugar trae calle y número, se busca por esa dirección y no por el nombre,
 * que puede llevar a otra parte. Sin ellos, se busca el texto tal como está.
 */
export function direccionParaMapa(lugar: string): string {
  const partes = lugar
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const i = partes.findIndex(
    (p) => CALLE_Y_NUMERO.test(p) && !NO_ES_CALLE.test(p),
  );
  if (i === -1) return lugar;
  const ciudad = partes.slice(i + 1).filter((p) => !REFERENCIA.test(p));
  // Sin ciudad se asume Temuco
  return [
    partes[i].replace("#", ""),
    ...(ciudad.length ? ciudad : ["Temuco"]),
  ].join(", ");
}

/** Muestra un lugar en el mapa */
export function enlaceLugar(lugar: string): string {
  const parametros = new URLSearchParams({ api: "1", query: paraMapa(lugar) });
  return `https://www.google.com/maps/search/?${parametros}`;
}

/** Ruta en auto ya cargada; sin punto de partida, desde la ubicación actual */
export function enlaceRuta(destino: string, origen?: string): string {
  const parametros = new URLSearchParams({
    api: "1",
    ...(origen ? { origin: paraMapa(origen) } : {}),
    destination: paraMapa(destino),
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${parametros}`;
}

/** Los lugares se escriben como texto libre: el país evita resultados de otra parte */
function paraMapa(lugar: string): string {
  const direccion = direccionParaMapa(lugar);
  return /\bchile\b/i.test(direccion) ? direccion : `${direccion}, Chile`;
}
