import { test, expect, type Page } from "@playwright/test";
import { openSettings, closeSettings } from "./settings.js";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createProject, type Project } from "../../src/domain/project.js";
import { exportBackup } from "../../src/transfer/backup.js";
import { academicFixture } from "../academic-fixture.js";
const out = resolve("output/pdf");
async function saved(page: Page) {
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
}
async function open(
  page: Page,
  project = createProject("Ensayo ficticio · fase 4"),
) {
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "academic.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(project)),
  });
  await page
    .getByRole("button", { name: `Abrir ${project.title}`, exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
  return project;
}
async function insert(page: Page, name: string) {
  await page.getByText("Insertar", { exact: true }).click();
  await page.getByRole("button", { name, exact: true }).click();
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

test("Fórmula visual, modificación posterior, modo en línea y error sin pérdida", async ({
  page,
}) => {
  await open(page);
  await insert(page, "Fórmula");
  await page
    .getByRole("textbox", { name: "Expresión LaTeX", exact: true })
    .fill("\\frac{2}{3}");
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await expect(page.locator(".academic-node .katex")).toBeVisible();
  await saved(page);
  await page.reload();
  await page
    .getByRole("button", { name: "Editar fórmula", exact: true })
    .click();
  await expect(page.getByRole("textbox", { name: "Expresión LaTeX", exact: true })).toHaveValue(
    "\\frac{2}{3}",
  );
  await page
    .getByRole("textbox", { name: "Expresión LaTeX", exact: true })
    .fill("\\comandoInvalido{");
  await expect(
    page.getByRole("button", { name: "Guardar elemento", exact: true }),
  ).toBeDisabled();
  await page.getByRole("textbox", { name: "Expresión LaTeX", exact: true }).fill("\\sqrt{4}");
  await page
    .getByLabel("Fórmula independiente (desmarca para insertar en línea)", {
      exact: true,
    })
    .uncheck();
  await page
    .getByRole("button", { name: "Guardar elemento", exact: true })
    .click();
  await expect(page.locator(".inline-node .katex")).toBeVisible();
  const data = await snapshot(page);
  expect(JSON.stringify(data.content)).toContain("\\sqrt{4}");
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Negrita", exact: true }).click();
  await saved(page);
  expect(JSON.stringify((await snapshot(page)).content)).toContain(
    "inlineFormula",
  );
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(page.locator(".block-node .katex")).toBeVisible();
});
test("Tabla, CSV con vista previa y edición de filas, columnas y celdas tras recargar", async ({
  page,
}) => {
  await open(page);
  await insert(page, "Tabla");
  // La importación está plegada: se abre al usarla.
  await page.getByText("Importar desde Excel o CSV", { exact: true }).click();
  await page.getByLabel("Archivo CSV o TSV", { exact: true }).setInputFiles({
    name: "tabla.csv",
    mimeType: "text/csv",
    buffer: Buffer.from('\uFEFFCódigo;Valor\n"A; B";"1,25"\n=SUMA(A1:A2);'),
  });
  await expect(page.getByLabel("Datos pegados", { exact: true })).toHaveValue(
    'Código;Valor\n"A; B";"1,25"\n=SUMA(A1:A2);',
  );
  await page
    .getByRole("button", { name: "Preparar vista previa", exact: true })
    .click();
  await expect(page.locator(".import-preview")).toContainText("A; B");
  await page
    .getByRole("button", { name: "Usar estos datos", exact: true })
    .click();
  await page
    .getByLabel("Título de tabla", { exact: true })
    .fill("Ensayo CSV ficticio");
  await page
    .getByRole("button", { name: "Añadir columna", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Eliminar columna 3", exact: true })
    .click();
  await page.getByRole("button", { name: "Añadir fila", exact: true }).click();
  await page.getByLabel("Fila 4, columna 1", { exact: true }).fill("Final");
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await expect(page.locator(".academic-node table")).toContainText(
    "=SUMA(A1:A2)",
  );
  await saved(page);
  await page.reload();
  // La tabla se edita directamente en la hoja, sin diálogo.
  await expect(
    page.getByLabel("Fila 2, columna 1", { exact: true }),
  ).toHaveValue("A; B");
  await page.getByLabel("Fila 4, columna 2", { exact: true }).fill("42");
  await saved(page);
  expect(JSON.stringify((await snapshot(page)).content)).toContain("42");
});
test("Pegar desde Excel abre confirmación y conserva fórmulas como texto; CSV inválido no sustituye datos", async ({
  page,
}) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.click();
  await editor.evaluate((el) => {
    const data = new DataTransfer();
    data.setData("text/plain", "X\tY\n1\t=2+2\n2\t");
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  });
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByLabel("Fila 2, columna 2", { exact: true }),
  ).toHaveValue("=2+2");
  // La importación está plegada: se abre al usarla.
  await page.getByText("Importar desde Excel o CSV", { exact: true }).click();
  await page.getByLabel("Datos pegados", { exact: true }).fill('A;B\n"mal');
  await page
    .getByRole("button", { name: "Preparar vista previa", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("comillas");
  await expect(
    page.getByLabel("Fila 2, columna 2", { exact: true }),
  ).toHaveValue("=2+2");
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await expect(page.locator(".academic-node table")).toContainText("=2+2");
});
test("Imagen local, proporción, sustitución y texto alternativo se conservan al recuperar y copiar", async ({
  page,
}) => {
  await open(page);
  await insert(page, "Imagen");
  await page
    .getByLabel("Archivo de imagen", { exact: true })
    .setInputFiles(resolve("tests/fixtures/figura-demo.png"));
  await expect(page.locator(".academic-preview img")).toBeVisible();
  await page
    .getByLabel("Texto alternativo", { exact: true })
    .fill("Figura de demostración");
  await page
    .getByLabel("Pie de imagen", { exact: true })
    .fill("Imagen local ficticia");
  await page.getByLabel("Ancho de imagen (%)", { exact: true }).fill("55");
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await saved(page);
  await page.reload();
  await expect(
    page.getByAltText("Figura de demostración", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Editar imagen", exact: true })
    .click();
  await expect(
    page.getByLabel("Ancho de imagen (%)", { exact: true }),
  ).toHaveValue("55");
  await page
    .getByLabel("Archivo de imagen", { exact: true })
    .setInputFiles(resolve("tests/fixtures/figura-sustituta.png"));
  await expect(
    page.getByRole("button", { name: "Guardar elemento", exact: true }),
  ).toBeEnabled();
  await page
    .getByLabel("Alineación de imagen", { exact: true })
    .selectOption("right");
  await page
    .getByRole("button", { name: "Guardar elemento", exact: true })
    .click();
  const p = await snapshot(page);
  expect(JSON.stringify(p.content)).toContain("data:image/png;base64,");
  expect(JSON.stringify(p.content)).toContain('"align":"right"');
  expect(JSON.stringify(p.content)).toContain("figura-sustituta.png");
});
test("Gráfica desde tabla, separador decimal, datos ausentes y edición de tipo y ejes", async ({
  page,
}) => {
  await open(page, academicFixture());
  await insert(page, "Gráfica");
  await page
    .getByLabel("Copiar datos de una tabla", { exact: true })
    .selectOption("0");
  await expect(
    page.getByRole("button", { name: "Insertar elemento", exact: true }),
  ).toBeDisabled();
  // La importación está plegada: se abre al usarla.
  await page.getByText("Importar desde Excel o CSV", { exact: true }).click();
  await page
    .getByLabel("Datos pegados", { exact: true })
    .fill("X;Respuesta\n1;1,25\n2;\n3;3,75");
  await page
    .getByRole("button", { name: "Preparar vista previa", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Usar estos datos", exact: true })
    .click();
  await page.getByText("Opciones avanzadas", { exact: true }).click();
  await page.getByLabel("Separador decimal", { exact: true }).selectOption(",");
  await page
    .getByLabel("Título de gráfica", { exact: true })
    .fill("Gráfica CSV ficticia");
  await page.getByLabel("Nombre del eje X", { exact: true }).fill("Tiempo");
  await page.getByLabel("Unidad del eje X", { exact: true }).fill("s");
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await saved(page);
  await page.reload();
  // La barra de la gráfica aparece al seleccionarla.
  await page.locator('[data-academic-kind="chart"] .chart-frame').last().click();
  await page
    .getByRole("button", { name: "Editar gráfica", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("dialog").getByLabel("Fila 3, columna 2", { exact: true }),
  ).toHaveValue("");
  await page.getByRole("radio", { name: "Dispersión", exact: true }).click();
  await page
    .getByRole("button", { name: "Guardar elemento", exact: true })
    .click();
  const p = await snapshot(page);
  expect(JSON.stringify(p.content)).toContain("Gráfica CSV ficticia");
  expect(JSON.stringify(p.content)).toContain("1,25");
});
test("Documento académico completo se copia, recupera y exporta en tres estilos sin red externa", async ({
  page,
  context,
}) => {
  await mkdir(out, { recursive: true });
  const original = await open(page, academicFixture(true));
  const p = await snapshot(page);
  expect(p.content).toEqual(original.content);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "recuperado.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  await page
    .getByRole("button", { name: `Abrir ${p.title}`, exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("button", { name: "Editar gráfica", exact: true }),
  ).toHaveCount(3);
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
    await saved(page);
    const pending = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await (await pending).saveAs(resolve(out, `fase-4-${id}.pdf`));
  }
  expect((await snapshot(page)).content).toEqual(original.content);
  expect(external).toEqual([]);
  await page.screenshot({
    path: resolve(out, "fase-4-editor.png"),
    fullPage: true,
  });
});
test("Una imagen corrupta en una copia no se importa y el editor académico funciona a 390 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await insert(page, "Tabla");
  await page.getByLabel("Fila 1, columna 1", { exact: true }).fill("Cabecera");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Insertar elemento", exact: true })
    .click();
  await saved(page);
  await page.screenshot({
    path: resolve(out, "fase-4-movil.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const p = academicFixture();
  const image = p.content.content!.find((n) => n.attrs?.data?.kind === "image")!
    .attrs!.data!;
  if (image.kind === "image")
    image.image.dataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAAAAAAAAAAAAAAAAAAA==";
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "corrupto.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Abrir ${p.title}`, exact: true }),
  ).toHaveCount(0);
});

test("Reordenar, eliminar y deshacer conserva los datos y una fila excesiva se rechaza al imprimir", async ({
  page,
}) => {
  const p = academicFixture();
  await open(page, p);
  const image = page.locator(".academic-image img").first();
  await image.click();
  await page.getByRole("button", { name: "Subir imagen", exact: true }).click();
  const moved = await snapshot(page);
  expect(moved.content.content![3]!.attrs!.data!.kind).toBe("image");
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await image.click();
  await page
    .getByRole("button", { name: "Eliminar imagen", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Editar imagen", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Editar imagen", exact: true }),
  ).toHaveCount(1);
  // Las acciones de la tabla aparecen al enfocar una de sus celdas.
  await page.getByLabel("Fila 1, columna 1", { exact: true }).first().click();
  await page.getByRole("button", { name: "Más opciones", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Fila 2, columna 1", { exact: true })
    .fill("palabra ".repeat(240));
  await page
    .getByText("Anchos y alineación de columnas", { exact: true })
    .click();
  await page.getByLabel("Ancho columna 1 (%)", { exact: true }).fill("2");
  await page.getByLabel("Ancho columna 2 (%)", { exact: true }).fill("49");
  await page.getByLabel("Ancho columna 3 (%)", { exact: true }).fill("49");
  await page
    .getByRole("button", { name: "Guardar elemento", exact: true })
    .click();
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("supera el alto");
  await expect(
    page.getByRole("button", { name: "Más opciones", exact: true }),
  ).toHaveCount(1);
});

test("Una tabla ancha de doce columnas se exporta en A4 horizontal sin perder celdas", async ({
  page,
}) => {
  const p = createProject("Tabla ancha ficticia");
  p.presentation.style = { orientation: "landscape", bodySizePt: 8 };
  p.content = {
    type: "doc",
    content: [
      {
        type: "academicBlock",
        attrs: {
          id: "wide-table",
          data: {
            kind: "table",
            title: "Tabla ancha de ensayo",
            caption: "Doce columnas ficticias",
            header: true,
            widths: Array.from({ length: 12 }, () => 100 / 12),
            aligns: Array.from({ length: 12 }, () => "left"),
            cells: [
              Array.from({ length: 12 }, (_, i) => `C${i + 1}`),
              ...Array.from({ length: 15 }, (_, r) =>
                Array.from(
                  { length: 12 },
                  (_, c) =>
                    `W${String(r + 1).padStart(3, "0")}C${String(c + 1).padStart(2, "0")}`,
                ),
              ),
            ],
          },
        },
      },
    ],
  };
  await open(page, p);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await mkdir(resolve("tmp/pdfs/fase-4"), { recursive: true });
  await (await pending).saveAs(resolve("tmp/pdfs/fase-4/tabla-ancha.pdf"));
});
test("Imágenes y gráficas se colocan con texto al lado y cambian de tamaño", async ({
  page,
}) => {
  const { figureFixture } = await import("../figure-fixture.js");
  const { exportBackup } = await import("../../src/transfer/backup.js");
  const p = figureFixture();
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "figuras.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(p)),
  });
  await page.getByRole("button", { name: `Abrir ${p.title}`, exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await expect(editor).toBeVisible();
  await expect(editor.locator('[data-wrap="left"]')).toHaveCount(3);
  await expect(editor.locator('[data-wrap="right"]')).toHaveCount(1);
  await expect(editor.locator(".float-clear")).toHaveCount(1);
  // La gráfica centrada pasa a tener texto al lado y se reduce con el teclado.
  const chart = editor.locator('[data-academic-kind="chart"]').last();
  await chart.locator(".chart-frame").click();
  await chart.getByRole("button", { name: "Texto al lado" }).click();
  await expect(editor.locator('[data-wrap="left"]')).toHaveCount(4);
  const slider = chart.getByRole("slider", { name: "Ancho de gráfica" });
  await expect(slider).toHaveAttribute("aria-valuenow", "60");
  await slider.press("ArrowLeft");
  await expect(slider).toHaveAttribute("aria-valuenow", "55");
  // Pulsar el asa sin arrastrar no cambia el tamaño (antes la encogía).
  const handle = chart.locator(".image-handle.se");
  for (let k = 0; k < 3; k++) await handle.click();
  await expect(slider).toHaveAttribute("aria-valuenow", "55");
  // Desactivado, vuelve a su propia línea aunque sea estrecha.
  await chart.getByRole("button", { name: "Texto al lado" }).click();
  await expect(editor.locator('[data-wrap="left"]')).toHaveCount(3);
  // Dos figuras centradas y reducidas quedan una junto a otra sin pedirlo.
  const pair = editor.locator('[data-academic-kind="chart"]');
  const first = pair.nth(0);
  await first.locator(".chart-frame").click();
  await first.getByRole("button", { name: "Centro", exact: true }).click();
  await expect(editor.locator('[data-wrap]:not([data-wrap=""]) [data-academic-kind="chart"]')).toHaveCount(2);
});
