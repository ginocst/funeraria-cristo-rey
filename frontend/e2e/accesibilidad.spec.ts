import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

// Accesibilidad automatizada (axe-core) contra WCAG 2.2 AA, con los datos demo.
// Falla ante hallazgos críticos o serios. No reemplaza la revisión manual con
// teclado y lector de pantalla
const CONTRASENA = "CristoRey#2026!";
const NORMAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function revisar(page: Page, info: TestInfo, rutas: string[]) {
  const graves: string[] = [];
  for (const ruta of rutas) {
    await page.goto(ruta);
    await page.waitForLoadState("networkidle").catch(() => {});
    // Se revisa la pantalla ya dibujada, sin esqueletos de carga
    await expect(page.locator(".MuiSkeleton-root")).toHaveCount(0);
    await page.waitForTimeout(500);

    const { violations } = await new AxeBuilder({ page })
      .withTags(NORMAS)
      .analyze();
    for (const v of violations) {
      const detalle = `${ruta} · ${v.impact} · ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`;
      info.annotations.push({
        type: v.impact ?? "menor",
        description: detalle,
      });
      if (v.impact === "critical" || v.impact === "serious")
        graves.push(detalle);
    }
  }
  expect(graves, graves.join("\n")).toEqual([]);
}

async function ingresar(page: Page, email: string) {
  await page.goto("/ingresar");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/ingresar/);
}

test("accesibilidad de las pantallas públicas @movil", async ({
  page,
}, info) => {
  await revisar(page, info, ["/", "/catalogo", "/ingresar", "/recuperar"]);
});

test("accesibilidad de las pantallas del administrador", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  await ingresar(page, "renato.osses@cristorey.test");
  await revisar(page, info, [
    "/panel",
    "/solicitudes",
    "/solicitudes/nueva",
    "/solicitudes/1005",
    "/expedientes",
    "/expedientes/1004",
    "/expedientes/nuevo",
    "/calendario",
    "/clientes",
    "/convenios",
    "/inventario",
    "/proveedores",
    "/vehiculos",
    "/salas",
    "/ausencias",
    "/dias-libres",
    "/pagos",
    "/cobranza",
    "/gastos",
    "/donaciones",
    "/reportes",
    "/usuarios",
    "/configuracion",
    "/bitacora",
  ]);
});

test("accesibilidad de las pantallas del operario @movil", async ({
  page,
}, info) => {
  await ingresar(page, "pedro.soto@cristorey.test");
  await revisar(page, info, ["/itinerario", "/dias-libres", "/inventario"]);
});
