import type { SxProps, Theme } from "@mui/material";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { esES } from "@mui/x-date-pickers/locales";
import dayjs, { type Dayjs } from "dayjs";
import "dayjs/locale/es";
import { useState, type ReactNode } from "react";

type Props = {
  etiqueta: string;
  /** «2026-11-28», o «2026-11-28T17:00» si lleva hora; vacío sin fecha */
  valor: string | null | undefined;
  alCambiar: (valor: string) => void;
  conHora?: boolean;
  error?: boolean;
  ayuda?: ReactNode;
  deshabilitado?: boolean;
  /** Último día que se puede elegir */
  maximo?: string;
  sx?: SxProps<Theme>;
};

const textos = esES.components.MuiLocalizationProvider.defaultProps.localeText;

/**
 * Campo de fecha en formato día/mes/año (y hora de 24 horas), igual en todos los
 * navegadores. El campo nativo usa el idioma del navegador y puede mostrar mes/día/año
 */
export function CampoFecha({
  etiqueta,
  valor,
  alCambiar,
  conHora,
  error,
  ayuda,
  deshabilitado,
  maximo,
  sx,
}: Props) {
  const formato = conHora ? "YYYY-MM-DDTHH:mm" : "YYYY-MM-DD";
  const aFecha = (texto: Props["valor"]) => (texto ? dayjs(texto) : null);
  // Al teclear el año pasa por 0002, 0020 y 0202: esas fechas todavía no cuentan
  const aTexto = (f: Dayjs | null) =>
    f?.isValid() && f.year() >= 1900 ? f.format(formato) : "";

  // Mientras se escribe, la fecha a medias se guarda aquí y hacia afuera va vacía
  const [fecha, setFecha] = useState(() => aFecha(valor));
  const [anterior, setAnterior] = useState(valor);
  if (valor !== anterior) {
    setAnterior(valor);
    if ((valor ?? "") !== aTexto(fecha)) setFecha(aFecha(valor));
  }

  const comunes = {
    label: etiqueta,
    value: fecha,
    onChange: (f: Dayjs | null) => {
      setFecha(f);
      alCambiar(aTexto(f));
    },
    disabled: deshabilitado,
    maxDate: maximo ? dayjs(maximo) : undefined,
    sx,
    slotProps: {
      textField: {
        // La misma altura que los demás campos del sistema
        size: "small" as const,
        fullWidth: !sx,
        helperText: ayuda,
        // Sin la propiedad, el selector marca por sí mismo las fechas imposibles
        ...(error ? { error: true } : {}),
      },
    },
  };

  return (
    <LocalizationProvider
      dateAdapter={AdapterDayjs}
      adapterLocale="es"
      localeText={textos}
    >
      {conHora ? (
        <DateTimePicker {...comunes} format="DD/MM/YYYY HH:mm" ampm={false} />
      ) : (
        <DatePicker {...comunes} format="DD/MM/YYYY" />
      )}
    </LocalizationProvider>
  );
}
