import { test, expect, type Page } from "@playwright/test";
import { openSettings, closeSettings } from "./settings.js";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { scholarlyFixture } from "../scholarly-fixture.js";
import { createProject, type Project } from "../../src/domain/project.js";
import { exportBackup } from "../../src/transfer/backup.js";
const out = resolve("output/pdf");
async function saved(page: Page) {
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
}
async function open(page: Page, p = createProject("Bibliografía ficticia")) {
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "referencias.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  await page
    .getByRole("button", { name: `Abrir ${p.title}`, exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
  return p;
}
async function panel(page: Page) {
  await openSettings(page, "Referencias");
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
async function insert(page: Page, name: string) {
  await page.getByText("Insertar", { exact: true }).click();
  await page.getByRole("button", { name, exact: true }).click();
}

test("Bibliografía manual, citas numéricas, reordenación y recuperación sin pérdida", async ({
  page,
}) => {
  await open(page);
  await panel(page);
  for (const [author, title, year] of [
    ["Alicia Ejemplo", "Manual de ensayo ficticio", "2026"],
    ["Bruno Ejemplo", "Segundo título ficticio", "2025"],
  ]) {
    await page
      .getByRole("button", { name: "Añadir referencia", exact: true })
      .click();
    await page
      .getByRole("group", { name: "Ficha bibliográfica" })
      .getByRole("textbox", { name: "Autor o autores", exact: true }).fill(author!);
    await page
      .getByRole("group", { name: "Ficha bibliográfica" })
      .getByRole("textbox", { name: "Título de la referencia", exact: true })
      .fill(title!);
    await page
      .getByRole("group", { name: "Ficha bibliográfica" })
      .getByRole("textbox", { name: "Año", exact: true }).fill(year!);
    await page
      .getByRole("button", { name: "Guardar ficha", exact: true })
      .click();
  }
  await closeSettings(page);
  await insert(page, "Cita bibliográfica");
  await page
    .getByLabel("Referencia bibliográfica", { exact: true })
    .selectOption({ index: 1 });
  await page.getByLabel("Localizador opcional", { exact: true }).fill("p. 10");
  await page
    .getByRole("button", { name: "Insertar referencia", exact: true })
    .click();
  await expect(page.locator(".reference-node-label")).toHaveText("[1, p. 10]");
  await panel(page);
  await page
    .getByRole("button", { name: "Bajar referencia 1", exact: true })
    .click();
  await expect(page.locator(".reference-node-label")).toHaveText("[2, p. 10]");
  await page
    .getByRole("complementary", { name: "Bibliografía e índice" })
    .getByRole("button", { name: "Eliminar referencia 2", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("se utiliza");
  const before = await snapshot(page);
  await page.reload();
  await expect(page.locator(".reference-node-label")).toHaveText("[2, p. 10]");
  expect((await snapshot(page)).scholarly).toEqual(before.scholarly);
});
test("Numeración de figuras y tablas y referencias cruzadas se actualizan al reordenar", async ({
  page,
}) => {
  const p = await open(page, scholarlyFixture());
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Figura 1" }),
  ).toHaveCount(1);
  const original = await snapshot(page);
  // La barra de la gráfica aparece al seleccionarla.
  await page.locator('[data-academic-kind="chart"] .chart-frame').first().click();
  await page
    .getByRole("button", { name: "Subir gráfica", exact: true })
    .first()
    .click();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Figura 2" }),
  ).toHaveCount(1);
  // El pie de la figura se edita en la hoja, en un campo junto al número.
  await expect(page.locator(".academic-image figcaption").first()).toContainText(
    "Figura 2.",
  );
  await expect(
    page
      .locator(".academic-image")
      .getByRole("textbox", { name: "Pie de la figura" })
      .first(),
  ).toHaveValue("Imagen ficticia de ensayo");
  // El título de la tabla se edita en la hoja, en un campo del propio pie.
  await expect(page.locator(".academic-table caption").first()).toContainText(
    "Tabla 1.",
  );
  await expect(
    page.getByRole("textbox", { name: "Título de tabla" }).first(),
  ).toHaveValue("Tabla de mediciones ficticias");
  const after = await snapshot(page);
  expect(after.scholarly).toEqual(p.scholarly);
  expect(after.content.content!.filter((n) => n.attrs?.data).length).toBe(
    original.content.content!.filter((n) => n.attrs?.data).length,
  );
  await page.reload();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Figura 2" }),
  ).toHaveCount(1);
  await insert(page, "Referencia cruzada");
  await page
    .getByLabel("Destino", { exact: true })
    .selectOption("second-table");
  await page
    .getByRole("button", { name: "Insertar referencia", exact: true })
    .click();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Tabla 2" }),
  ).toHaveCount(1);
});
test("Un destino eliminado se señala y bloquea PDF; deshacer lo recupera", async ({
  page,
}) => {
  await open(page, scholarlyFixture());
  await page.locator(".academic-image img").first().click();
  await page
    .getByRole("button", { name: "Eliminar imagen", exact: true })
    .first()
    .click();
  await expect(
    page
      .locator(".reference-node-label")
      .filter({ hasText: "Destino eliminado" }),
  ).toHaveCount(1);
  await saved(page);
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "destino se ha eliminado",
  );
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Figura 1" }),
  ).toHaveCount(1);
  await saved(page);
});
test("Copia completa conserva fichas, opciones, referencias y contenido", async ({
  page,
}) => {
  const original = await open(page, scholarlyFixture());
  const p = await snapshot(page);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "copia.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  const copies = page.getByRole("button", {
    name: `Abrir ${p.title}`,
    exact: true,
  });
  await expect(copies).toHaveCount(2);
  await copies.first().click();
  const restored = await snapshot(page);
  expect(restored.content).toEqual(original.content);
  expect(restored.scholarly).toEqual(original.scholarly);
  expect(restored.id).not.toBe(p.id);
});
test("Índice y bibliografía se exportan en tres plantillas con números reales y enlaces sin red externa", async ({
  page,
  context,
}) => {
  await mkdir(out, { recursive: true });
  await open(page, scholarlyFixture());
  const external: string[] = [];
  await context.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).hostname !== "127.0.0.1") {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  for (const [id, name] of [
    ["academica-clasica", "Académica clásica"],
    ["tecnica-minimalista", "Técnica minimalista"],
    ["academica-moderna", "Académica moderna"],
  ]) {
    await openSettings(page, "Universidad");
    await page
      .getByRole("button", { name: `Usar plantilla ${name}`, exact: true })
      .click();
    await closeSettings(page);
    const pending = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await (await pending).saveAs(resolve(out, `fase-5-${id}.pdf`));
    await expect(
      page.getByRole("status").filter({ hasText: "PDF generado:" }),
    ).toContainText("límite orientativo");
  }
  expect(external).toEqual([]);
  await panel(page);
  await page.screenshot({
    path: resolve(out, "fase-5-editor.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("páginas");
  await expect(
    page.getByTitle("Vista previa paginada", { exact: true }),
  ).toBeVisible();
});
test("Índice de varias páginas y cambio de orientación vuelven a paginar los destinos", async ({
  page,
}) => {
  await open(page, scholarlyFixture(true));
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await (await pending).saveAs(resolve(out, "fase-5-indice-largo.pdf"));
  await openSettings(page, "Estilo");
  await page.getByText("Página y márgenes", { exact: true }).click();
  await page
    .getByLabel("Orientación A4", { exact: true })
    .selectOption("landscape");
  const horizontal = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await (
    await horizontal
  ).saveAs(resolve("tmp/pdfs/fase-5/indice-horizontal.pdf"));
});
test("Validación de ficha y panel móvil sin desbordamiento", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await panel(page);
  await page
    .getByRole("button", { name: "Añadir referencia", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Ficha bibliográfica" })
    .getByRole("textbox", { name: "Título de la referencia", exact: true })
    .fill("Fuente ficticia");
  await page
      .getByRole("group", { name: "Ficha bibliográfica" })
      .getByRole("textbox", { name: "URL", exact: true }).fill("javascript:alert(1)");
  await page
    .getByRole("button", { name: "Guardar ficha", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("URL");
  await page
    .getByRole("group", { name: "Ficha bibliográfica" })
    .getByRole("textbox", { name: "URL", exact: true })
    .fill("https://example.org/fuente-ficticia");
  await page
    .getByRole("button", { name: "Guardar ficha", exact: true })
    .click();
  await page.getByLabel("Incluir índice paginado", { exact: true }).check();
  await saved(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: resolve(out, "fase-5-movil.png"),
    fullPage: true,
  });
});

test("Las citas se editan y una referencia sin destino puede repararse antes de exportar", async ({
  page,
}) => {
  await open(page, scholarlyFixture());
  await page.locator(".academic-image img").first().click();
  await page
    .getByRole("button", { name: "Eliminar imagen", exact: true })
    .first()
    .click();
  await page
    .locator(".reference-node-label")
    .filter({ hasText: "Destino eliminado" })
    .click();
  await page
    .getByRole("button", { name: "Editar referencia", exact: true })
    .click();
  await page
    .getByLabel("Destino", { exact: true })
    .selectOption("second-image");
  await page
    .getByRole("button", { name: "Guardar referencia", exact: true })
    .click();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "Figura 4" }),
  ).toHaveCount(1);
  await page
    .locator(".reference-node-label")
    .filter({ hasText: "[1, p. 12]" })
    .click();
  await page.getByRole("button", { name: "Editar cita", exact: true }).click();
  await page
    .getByLabel("Referencia bibliográfica", { exact: true })
    .selectOption("ref-b");
  await page.getByLabel("Localizador opcional", { exact: true }).fill("p. 99");
  await page
    .getByRole("button", { name: "Guardar referencia", exact: true })
    .click();
  await expect(
    page.locator(".reference-node-label").filter({ hasText: "[2, p. 99]" }),
  ).toHaveCount(1);
  const p = await snapshot(page);
  expect(JSON.stringify(p.content)).toContain('"targetId":"second-image"');
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await (
    await pending
  ).saveAs(resolve("tmp/pdfs/fase-5/referencias-reparadas.pdf"));
});
test("Se puede quitar «Figura N.» solo de una imagen concreta", async ({
  page,
}) => {
  await open(page, scholarlyFixture());
  const caption = page.locator(".academic-image figcaption").first();
  await expect(caption).toContainText(/Figura \d+\./);
  const image = page.locator(".academic-image").first();
  await image.locator("img").click();
  await image.getByRole("button", { name: "Quitar número", exact: true }).click();
  await expect(caption).not.toContainText("Figura");
  // Las demás figuras siguen numeradas y la secuencia se recalcula.
  await expect(page.getByRole("figure").nth(1)).toHaveAccessibleName(/^Figura 1\./);
  await expect(page.locator(".academic-image .figure-prefix").first()).toContainText("Figura 4.");
  await expect(
    page.getByRole("button", { name: "Poner número", exact: true }),
  ).toHaveCount(1);
  const saved = await snapshot(page);
  expect(
    saved.content.content!.some(
      (n) => (n.attrs?.data as { unnumbered?: boolean })?.unnumbered,
    ),
  ).toBe(true);
  await page.screenshot({ path: "tmp/revision/sin-numero.png" });
});
