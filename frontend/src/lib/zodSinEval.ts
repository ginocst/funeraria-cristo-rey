// La política de seguridad de contenido no permite evaluar código en tiempo de ejecución:
// Zod valida sin generar funciones (jitless). Se importa antes que cualquier formulario
import { config } from "zod";

config({ jitless: true });
