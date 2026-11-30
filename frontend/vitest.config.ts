import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.test.{ts,tsx}"],
    // Meta del plan de pruebas: 70 % en las funciones críticas de la interfaz
    coverage: {
      provider: "v8",
      include: ["src/lib/{rut,mapas,formato}.ts"],
      reporter: ["text"],
      thresholds: { statements: 70, functions: 70, lines: 70 },
    },
  },
});
