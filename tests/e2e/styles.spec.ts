import { test, expect, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { phase2Fixture } from "../phase2-fixture.js";
import { exportBackup } from "../../src/transfer/backup.js";
import type { Project } from "../../src/domain/project.js";
const out = resolve("output/pdf");
async function saved(page: Page) {
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Guardado en este dispositivo" }),
  ).toBeVisible();
}
async function open(page: Page) {
  const p = phase2Fixture();
  p.title = "Memoria ficticia · estilos";
  p.cover.school = "Escuela de demostración";
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "estilos.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  await page
    .getByRole("button", { name: `Abrir ${p.title}`, exact: true })
    .click();
  await page
    .getByRole("button", { name: "Personalizar estilos", exact: true })
    .click();
  return p;
}
async function snapshot(page: Page): Promise<Project> {
  await saved(page);
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  const path = await (await pending).path();
  return (JSON.parse(await readFile(path!, "utf8")) as { project: Project })
    .project;
}
async function section(page: Page, name: string) {
  const summary = page
    .locator(".style-panel summary")
    .filter({ hasText: name });
  if ((await summary.locator("..").getAttribute("open")) === null)
    await summary.click();
}

test("Personalizar, recargar, copiar e importar conserva todo el contenido y las medidas", async ({
  page,
}) => {
  const p = await open(page);
  await page
    .getByRole("button", { name: "Paleta Granate", exact: true })
    .click();
  await page
    .getByLabel("Hexadecimal: Texto normal", { exact: true })
    .fill("#24313f");
  await section(page, "Tipografía y espaciado");
  await page
    .getByLabel("Fuente del cuerpo", { exact: true })
    .selectOption("Source Sans 3");
  await page.getByLabel("Texto (pt)", { exact: true }).fill("12");
  await page.getByLabel("Interlineado", { exact: true }).fill("1.6");
  await page.getByLabel("Sangría (mm)", { exact: true }).fill("3");
  await section(page, "Página y márgenes");
  await page.getByLabel("Izquierdo (mm)", { exact: true }).fill("30");
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await expect(editor).toHaveCSS("color", "rgb(36, 49, 63)");
  await expect(editor).toHaveCSS("font-family", '"Source Sans 3"');
  const first = await snapshot(page);
  expect(first.content).toEqual(p.content);
  expect(first.presentation.style).toMatchObject({
    titleColor: "#74283e",
    bodyFont: "Source Sans 3",
    bodySizePt: 12,
    lineHeight: 1.6,
    indentMm: 3,
    marginLeftMm: 30,
  });
  await page.reload();
  await expect(editor).toBeVisible();
  await page
    .getByRole("button", { name: "Personalizar estilos", exact: true })
    .click();
  await section(page, "Tipografía y espaciado");
  await expect(page.getByLabel("Texto (pt)", { exact: true })).toHaveValue(
    "12",
  );
  const next = await snapshot(page);
  expect(next.content).toEqual(p.content);
  expect(next.presentation).toEqual(first.presentation);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "estilo.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(next)),
  });
  const buttons = page.getByRole("button", {
    name: `Abrir ${p.title}`,
    exact: true,
  });
  await expect(buttons).toHaveCount(2);
  await buttons.last().click();
  await expect(editor).toHaveCSS("color", "rgb(36, 49, 63)");
  await expect(editor).toHaveCSS("font-family", '"Source Sans 3"');
});
test("Mis estilos se guarda, duplica, renombra y aplica a otro documento sin cambiar su texto", async ({
  page,
}) => {
  await open(page);
  await page
    .getByRole("button", { name: "Paleta Violeta", exact: true })
    .click();
  await section(page, "Mis estilos");
  await page
    .getByLabel("Nombre del estilo", { exact: true })
    .fill("Informe violeta");
  await page
    .getByRole("button", { name: "Guardar estilo actual", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Estilo guardado en este dispositivo." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Duplicar estilo", exact: true })
    .click();
  await expect(
    page.getByLabel("Estilos guardados").locator("option"),
  ).toHaveCount(3);
  await page
    .getByLabel("Estilos guardados")
    .selectOption({ label: "Informe violeta · copia" });
  await page
    .getByLabel("Nombre del estilo", { exact: true })
    .fill("Informe propio");
  await page
    .getByRole("button", { name: "Renombrar estilo", exact: true })
    .click();
  await expect(
    page
      .getByLabel("Estilos guardados")
      .locator("option")
      .filter({ hasText: "Informe propio" }),
  ).toHaveCount(1);
  await saved(page);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("Otro documento ficticio");
  await page
    .getByRole("button", { name: "Crear y empezar a escribir" })
    .click();
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Texto ajeno al estilo que se debe conservar.");
  await saved(page);
  await page
    .getByRole("button", { name: "Personalizar estilos", exact: true })
    .click();
  await section(page, "Mis estilos");
  await page
    .getByLabel("Estilos guardados")
    .selectOption({ label: "Informe propio" });
  await page
    .getByRole("button", { name: "Aplicar estilo", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("Texto ajeno al estilo");
  expect((await snapshot(page)).presentation.style?.titleColor).toBe("#613f83");
  await page
    .getByRole("button", { name: "Eliminar estilo", exact: true })
    .click();
  await expect(
    page.getByLabel("Estilos guardados").locator("option"),
  ).toHaveCount(2);
  expect((await snapshot(page)).presentation.style?.titleColor).toBe("#613f83");
  await page
    .getByRole("button", {
      name: "Restaurar valores de la plantilla",
      exact: true,
    })
    .click();
  expect((await snapshot(page)).presentation.style).toBeUndefined();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("Texto ajeno al estilo");
});
test("Los campos inválidos no alteran el estilo y cambiar de plantilla conserva las personalizaciones", async ({
  page,
}) => {
  const p = await open(page);
  await page
    .getByLabel("Hexadecimal: Títulos principales", { exact: true })
    .fill("#zzzzzz");
  await expect(
    page.getByLabel("Hexadecimal: Títulos principales", { exact: true }),
  ).toHaveAttribute("aria-invalid", "true");
  await page.getByText("Tipografía y espaciado", { exact: true }).click();
  await expect(
    page.getByLabel("Hexadecimal: Títulos principales", { exact: true }),
  ).toHaveValue("#000080");
  await page.getByLabel("Texto (pt)", { exact: true }).fill("100");
  await expect(page.getByLabel("Texto (pt)", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await page.getByLabel("Interlineado", { exact: true }).click();
  await expect(page.getByLabel("Texto (pt)", { exact: true })).toHaveValue(
    "11.3",
  );
  await page.getByLabel("Texto (pt)", { exact: true }).fill("13");
  await page
    .getByRole("button", { name: "Cambiar universidad y diseño" })
    .click();
  await page
    .getByRole("button", {
      name: "Usar plantilla Técnica minimalista",
      exact: true,
    })
    .click();
  const data = await snapshot(page);
  expect(data.presentation.style?.bodySizePt).toBe(13);
  expect(data.content).toEqual(p.content);
});
test("PDF personalizado vertical y horizontal, cabeceras, pies, numeración y funcionamiento sin red", async ({
  page,
  context,
}) => {
  await mkdir(out, { recursive: true });
  await open(page);
  await page
    .getByRole("button", { name: "Paleta Granate", exact: true })
    .click();
  await section(page, "Tipografía y espaciado");
  await page
    .getByLabel("Fuente del cuerpo", { exact: true })
    .selectOption("Source Sans 3");
  await page.getByLabel("Texto (pt)", { exact: true }).fill("12");
  await page.getByLabel("Interlineado", { exact: true }).fill("1.5");
  await section(page, "Página y márgenes");
  await page.getByLabel("Izquierdo (mm)", { exact: true }).fill("30");
  await page.getByLabel("Derecho (mm)", { exact: true }).fill("20");
  await section(page, "Cabeceras, pies y numeración");
  await page
    .getByLabel("Cabecera izquierda", { exact: true })
    .fill("INFORME FICTICIO");
  await page
    .getByLabel("Cabecera derecha", { exact: true })
    .fill("ESTILO PROPIO");
  await page
    .getByLabel("Texto del pie", { exact: true })
    .fill("PIE DEMOSTRATIVO");
  await page
    .getByLabel("Posición del número", { exact: true })
    .selectOption("center");
  await page.getByLabel("Empezar en", { exact: true }).fill("7");
  await saved(page);
  await page.screenshot({
    path: resolve(out, "fase-3-editor.png"),
    fullPage: true,
  });
  const external: string[] = [];
  await context.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).hostname !== "127.0.0.1") {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  async function pdf(name: string) {
    const pending = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await (await pending).saveAs(resolve(out, name));
  }
  await pdf("fase-3-personalizada-vertical.pdf");
  await page.getByLabel("Orientación A4").selectOption("landscape");
  await page.getByLabel("Portada sin número", { exact: true }).uncheck();
  await page.getByLabel("Empezar en", { exact: true }).fill("3");
  await page
    .getByLabel("Posición del número", { exact: true })
    .selectOption("left");
  await pdf("fase-3-personalizada-horizontal.pdf");
  await page.getByLabel("Mostrar cabecera", { exact: true }).uncheck();
  await page
    .getByLabel("Mostrar texto y línea del pie", { exact: true })
    .uncheck();
  await page
    .getByLabel("Posición del número", { exact: true })
    .selectOption("none");
  await pdf("fase-3-sin-cabeceras.pdf");
  expect(external).toEqual([]);
});
test("La personalización se puede usar a 390 px sin desbordamiento horizontal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await section(page, "Página y márgenes");
  await page.getByLabel("Izquierdo (mm)", { exact: true }).fill("28");
  await saved(page);
  await expect(page.getByLabel("Izquierdo (mm)", { exact: true })).toHaveValue(
    "28",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: resolve(out, "fase-3-movil.png"),
    fullPage: true,
  });
});

test("Los estilos de tabla se reflejan en la muestra y una cabecera demasiado larga impide exportar sin perder texto", async ({
  page,
}) => {
  const p = await open(page);
  await section(page, "Estilo de tablas y figuras");
  await page
    .getByLabel("Estilo de tabla", { exact: true })
    .selectOption("grid");
  await page
    .getByLabel("Hexadecimal: Bordes de tablas", { exact: true })
    .fill("#74283e");
  await expect(page.locator(".style-sample td").first()).toHaveCSS(
    "border-left-color",
    "rgb(116, 40, 62)",
  );
  await expect(page.locator(".style-sample td").first()).toHaveCSS(
    "border-left-style",
    "solid",
  );
  await section(page, "Cabeceras, pies y numeración");
  await page
    .getByLabel("Cabecera izquierda", { exact: true })
    .fill("W".repeat(60));
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("demasiado largos");
  const current = await snapshot(page);
  expect(current.content).toEqual(p.content);
});
