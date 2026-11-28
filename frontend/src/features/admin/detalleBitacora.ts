import { fecha, fechaHora, pesos } from "../../lib/formato";

/**
 * Convierte los datos que guarda la bitácora en filas legibles. Solo cambia la
 * forma de mostrarlos: lo registrado no se modifica
 */
export type FilaDetalle = { campo: string; antes?: string; despues: string };

type Datos = Record<string, unknown>;
/** Nombre de cada registro referenciado, por campo: { sucursal_id: { 1: "Casa Matriz" } } */
export type Nombres = Record<string, Record<string, string>>;

const CAMPOS: Record<string, string> = {
  abono_minimo_pct: "Abono mínimo",
  activo: "Activo",
  alto_cm: "Alto (cm)",
  ancho_cm: "Ancho (cm)",
  anio: "Año",
  anticipacion_minima_horas: "Horas de anticipación mínima",
  atributos: "Atributos",
  cantidad: "Cantidad",
  capacidad: "Capacidad",
  categoria: "Categoría",
  codigo: "Código",
  color: "Color",
  comentario: "Comentario",
  comuna: "Comuna",
  contacto: "Contacto",
  costo_informado: "Costo informado por unidad",
  costo_unitario: "Costo por unidad",
  cuotas: "Cuotas",
  desde: "Desde",
  descripcion: "Descripción",
  descuento: "Descuento",
  descuento_pct: "Descuento",
  dias: "Días pedidos",
  dias_aprobados: "Días aprobados",
  direccion: "Dirección",
  documento: "Factura o guía",
  duracion_servicio_horas: "Duración máxima del servicio (horas)",
  duracion_traslado_horas: "Duración del traslado (horas)",
  email: "Correo",
  estado: "Estado",
  evaluada_at: "Evaluada el",
  fecha: "Fecha",
  fecha_fallecimiento: "Fecha de fallecimiento",
  fecha_nacimiento: "Fecha de nacimiento",
  fin: "Término",
  folio: "Folio",
  funcion: "Función",
  hasta: "Hasta",
  infantil: "Modelo infantil",
  inicio: "Inicio",
  institucion: "Institución",
  largo_cm: "Largo (cm)",
  liberados: "Se liberaron los recursos",
  lugar: "Lugar",
  lugar_sepultura: "Lugar de sepultura",
  lugar_velatorio: "Lugar del velatorio",
  marca: "Marca",
  material: "Material",
  medidas: "Medidas",
  mensaje: "Mensaje",
  mes: "Mes",
  mfa_activo: "Verificación en dos pasos",
  modelo: "Modelo",
  monto: "Monto",
  motivo: "Observación",
  motivo_anulacion: "Motivo de la anulación",
  motivo_cancelacion: "Motivo de la cancelación",
  nombre: "Nombre",
  notas: "Notas",
  numero: "Número",
  numero_socio: "Número de socio",
  observaciones: "Observaciones",
  origen: "Origen",
  patente: "Patente",
  precio: "Precio",
  presentacion_previa_minutos: "Presentación previa (minutos)",
  proveedor_externo: "Proveedor externo",
  publico: "En el catálogo público",
  referencia: "Referencia",
  rol: "Rol",
  rubro: "Rubro",
  rut: "RUT",
  sepultura_detalle: "Ubicación de la sepultura",
  stock: "Stock",
  stock_contado: "Stock contado",
  stock_inicial: "Stock inicial",
  sucursal: "Sucursal",
  suplencia_hasta: "Suplencia hasta",
  telefono: "Teléfono",
  tipo: "Tipo",
  traslado_at: "Traslado",
  ultimo_acceso_at: "Último acceso",
  umbral_minimo: "Stock mínimo",
  umbral_stock: "Stock mínimo de productos nuevos",
  umbral_stock_infantil: "Stock mínimo de urnas infantiles",
  unidades_retiradas: "Unidades retiradas",
  valor_servicio: "Valor del servicio",
  velatorio_inicio: "Inicio del velatorio",
  vencimiento: "Vencimiento",
  vigencia_desde: "Vigente desde",
  vigencia_hasta: "Vigente hasta",
  vista: "Vista de la foto",
};

/** Valores que se guardan como código interno */
const VALORES: Record<string, string> = {
  abierta: "Abierta",
  abierto: "Abierto",
  aceptada: "Aceptada",
  anulacion: "Anulación",
  anulado: "Anulado",
  aprobada: "Aprobada",
  ataud: "Ataúd",
  cancelada: "Cancelada",
  cerrado: "Cerrado",
  con_observaciones: "Con observaciones",
  cuota_mortuoria: "Cuota mortuoria",
  descartada: "Descartada",
  disponible: "Disponible",
  ejecutada: "Ejecutada",
  en_revision: "En revisión",
  en_servicio: "En servicio",
  fuera_de_servicio: "Fuera de servicio",
  licencia: "Licencia",
  mantenimiento: "En mantenimiento",
  no_aplica: "No aplica",
  pendiente: "Pendiente",
  rechazada: "Rechazada",
  sepultacion: "Sepultación",
  urna_cremacion: "Urna de cremación",
  validada: "Validada",
  misa: "Misa o responso",
};
const CON_CODIGOS = new Set(["estado", "tipo", "origen", "funcion", "vista"]);

const MONTOS = new Set([
  "costo_informado",
  "costo_unitario",
  "descuento",
  "monto",
  "pagado",
  "saldo",
  "total",
  "precio",
  "precio_unitario",
  "valor_servicio",
]);

/** Datos internos que no le dicen nada a quien lee */
const OCULTOS = new Set([
  "id",
  "created_at",
  "updated_at",
  "created_by",
  "updated_by",
  "deleted_at",
  "intervalo",
  "foto_ruta",
  "foto_url",
  "critico",
  "ruta",
  "sha256",
]);

/** Referencias a otro registro: solo interesan cuando cambian */
const esReferencia = (clave: string) =>
  clave.endsWith("_id") || clave === "evaluada_por" || clave === "resuelta_por";

const capitalizada = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const nombreCampo = (clave: string) =>
  CAMPOS[clave] ??
  capitalizada(clave.replace(/_(id|at|por)$/, "").replaceAll("_", " "));

const esSimple = (v: unknown) => v === null || typeof v !== "object";

/** Listas y objetos anidados se omiten, salvo que sean datos simples (como las cuotas) */
function texto(clave: string, v: unknown): string | null {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) {
    if (v.every(esSimple)) return v.map((x) => texto(clave, x)).join(", ");
    if (clave !== "cuotas") return null;
    return v.map((x) => enLinea(x as Datos)).join("\n");
  }
  if (typeof v === "object")
    return clave === "atributos" ? enLinea(v as Datos) || "—" : null;
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (esReferencia(clave)) return `N.º ${String(v)}`;
  if (MONTOS.has(clave)) return pesos(v as number);
  if (clave === "descuento_pct" || clave === "abono_minimo_pct")
    return `${String(v)} %`;
  const s = String(v);
  // Una fecha sin hora (o a medianoche exacta) no se convierte de zona horaria
  const dia = s.match(/^(\d{4}-\d{2}-\d{2})([T ]00:00:00(\.0+)?Z?)?$/);
  if (dia) return fecha(dia[1]);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return fechaHora(s);
  return CON_CODIGOS.has(clave) ? (VALORES[s] ?? capitalizada(s)) : s;
}

const enLinea = (datos: Datos) =>
  Object.entries(datos)
    .filter(([k]) => !OCULTOS.has(k) && !esReferencia(k))
    .map(([k, v]) => `${nombreCampo(k)}: ${texto(k, v) ?? "—"}`)
    .join(", ");

/**
 * Con datos anteriores y posteriores muestra solo lo que cambió; con uno solo,
 * lo que se registró o lo que se eliminó
 */
export function filasDetalle(
  antes: Datos | null | undefined,
  despues: Datos | null | undefined,
  nombres: Nombres = {},
): FilaDetalle[] {
  const comparar = !!antes && !!despues;
  const datos = despues ?? antes ?? {};
  const claves = comparar
    ? [...new Set([...Object.keys(antes), ...Object.keys(despues)])]
    : Object.keys(datos);

  return claves.flatMap((clave) => {
    if (OCULTOS.has(clave)) return [];
    const campo = nombreCampo(clave);
    if (!comparar) {
      if (esReferencia(clave)) return [];
      const valor = texto(clave, datos[clave]);
      return valor === null || valor === "—" ? [] : [{ campo, despues: valor }];
    }
    // Al validar una compra interesan ambos costos, aunque sean iguales
    if (clave === "costo_informado" && "costo_unitario" in despues) return [];
    const validacion = clave === "costo_unitario" && "costo_informado" in antes;
    // Lo que no viene en los datos nuevos no cambió
    if (!(clave in despues)) return [];
    // Un vínculo que recién aparece es un dato interno
    if (esReferencia(clave) && !(clave in antes)) return [];
    const mostrar = (v: unknown) =>
      nombres[clave]?.[String(v)] ?? texto(clave, v);
    const previo = mostrar(antes[validacion ? "costo_informado" : clave]);
    const nuevo = mostrar(despues[clave]);
    if (previo === null || nuevo === null) return [];
    if (previo === nuevo && !validacion) return [];
    return [{ campo, antes: previo, despues: nuevo }];
  });
}
