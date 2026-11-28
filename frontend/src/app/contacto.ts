/**
 * Datos de contacto de la funeraria que muestran las páginas públicas.
 * Están en un solo lugar para que un cambio de teléfono o dirección se haga una vez.
 */
import { enlaceLugar } from "../lib/mapas";

export type SucursalPublica = {
  nombre: string;
  direccion: string;
  /** Población o referencia de ubicación, si corresponde */
  sector?: string;
  ciudad: string;
  telefono: string;
  /** Enlace para llamar desde el teléfono (formato internacional, sin espacios). */
  telefonoEnlace: string;
  /** Abre Google Maps con la calle y el número */
  mapa: string;
};

const SUCURSAL_BLANCO_ENCALADA: SucursalPublica = {
  nombre: "Sucursal Blanco Encalada",
  direccion: "Blanco Encalada #142",
  sector: "Entre Lautaro y Miraflores",
  ciudad: "Temuco, Araucanía",
  telefono: "9 6729 4759",
  telefonoEnlace: "tel:+56967294759",
  mapa: enlaceLugar("Blanco Encalada 142, 4781096 Temuco, Araucanía"),
};

const CASA_MATRIZ: SucursalPublica = {
  nombre: "Casa Matriz",
  direccion: "Manuel Montt #1991",
  sector: "Pobl. Santa Elena",
  ciudad: "Temuco, Araucanía",
  telefono: "9 8601 7135",
  telefonoEnlace: "tel:+56986017135",
  mapa: enlaceLugar("Manuel Montt 1991, Temuco"),
};

export const SUCURSALES: SucursalPublica[] = [
  SUCURSAL_BLANCO_ENCALADA,
  CASA_MATRIZ,
];

/** La Sucursal Blanco Encalada es la principal: su teléfono va en la cabecera y en el arco. `sucursales` trae ambas. */
export const CONTACTO = {
  ...SUCURSAL_BLANCO_ENCALADA,
  sucursales: SUCURSALES,
  cobertura: "Temuco",
};
