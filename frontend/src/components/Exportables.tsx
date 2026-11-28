import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import TableViewRoundedIcon from "@mui/icons-material/TableViewRounded";
import { Button } from "@mui/material";
import { useState } from "react";
import { descargarBlob, guardarBlob } from "../api/cliente";
import { useAvisar } from "./Notificador";
import { VisorPdf } from "./VisorPdf";

/**
 * Botones «Excel» y «Ver PDF» de un listado.
 * La API ofrece ambos en la misma ruta, con extensión .xlsx y .pdf
 */
export function Exportables({
  titulo,
  ruta,
  consulta = "",
  archivo,
}: {
  titulo: string;
  ruta: string;
  consulta?: string;
  archivo: string;
}) {
  const avisar = useAvisar();
  const [verPdf, setVerPdf] = useState(false);

  const excel = async () => {
    try {
      guardarBlob(
        await descargarBlob(`${ruta}.xlsx${consulta}`),
        `${archivo}.xlsx`,
      );
    } catch {
      avisar("No se pudo descargar el Excel.", "error");
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<TableViewRoundedIcon />}
        onClick={excel}
      >
        Excel
      </Button>
      <Button
        variant="outlined"
        startIcon={<PictureAsPdfRoundedIcon />}
        onClick={() => setVerPdf(true)}
      >
        Ver PDF
      </Button>
      <VisorPdf
        abierto={verPdf}
        titulo={titulo}
        ruta={`${ruta}.pdf${consulta}`}
        nombreArchivo={`${archivo}.pdf`}
        alCerrar={() => setVerPdf(false)}
      />
    </>
  );
}
