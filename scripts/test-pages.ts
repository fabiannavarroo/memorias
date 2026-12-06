import { stabilityFixture } from "../tests/stability-fixture.js";
import { academicFixture, tinyPng } from "../tests/academic-fixture.js";
import { createServer, type Server } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import { scholarlyFixture } from "../tests/scholarly-fixture.js";
import { exportBackup } from "../src/transfer/backup.js";
import type { Project } from "../src/domain/project.js";
const root = resolve(import.meta.dirname, "..");
let server: Server | undefined;
const remote = process.env.MEMORIAS_PAGES_URL;
const base = remote ?? "http://127.0.0.1:4177/memorias/";
if (!remote) {
  const types: Record<string, string> = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
  };
  const dir = resolve(root, "pages-dist");
  server = createServer((req, res) => {
    void (async () => {
      const pathname = decodeURIComponent(
        new URL(req.url ?? "/", base).pathname,
      );
      if (!pathname.startsWith("/memorias/")) {
        res.writeHead(404);
        res.end();
        return;
      }
      const path = resolve(
        dir,
        pathname.slice("/memorias/".length) || "index.html",
      );
      if (!path.startsWith(dir + sep)) {
        res.writeHead(403);
        res.end();
        return;
      }
      try {
        res.setHeader("Content-Type", types[extname(path)] ?? "text/plain");
        res.end(await readFile(path));
      } catch {
        res.writeHead(404);
        res.end();
      }
    })();
  });
  await new Promise<void>((done) => server!.listen(4177, "127.0.0.1", done));
}
const browser = await chromium.launch();
const errors: string[] = [],
  badResponses: string[] = [],
  api: string[] = [],
  external: string[] = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.route(/^https?:\/\//, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/")) api.push(url.pathname);
    if (url.origin !== new URL(base).origin) {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(base);
  // El aviso de la versión web vive ahora en el botón ⓘ de almacenamiento.
  const info = page
    .getByLabel("Información sobre el almacenamiento", { exact: true })
    .first();
  await info.click();
  await expect(page.getByText("Solo en este navegador")).toBeVisible();
  await info.click();
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("Prueba web ficticia");
  await page
    .getByRole("button", { name: "Crear y empezar a escribir", exact: true })
    .click();
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.fill("Edición guardada en la web");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
  await page.reload();
  await expect(editor).toContainText("Edición guardada en la web");
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const fixture = scholarlyFixture();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "web.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(fixture)),
  });
  await page
    .getByRole("button", { name: `Abrir ${fixture.title}`, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Editar gráfica", exact: true }),
  ).toHaveCount(3);
  const downloaded = page.waitForEvent("download", { timeout: 120000 });
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  const pdf = await Promise.race([
    downloaded,
    page
      .getByRole("alert")
      .waitFor({ timeout: 120000 })
      .then(async () => {
        throw Error(
          (await page.getByRole("alert").allTextContents()).join(" "),
        );
      }),
  ]);
  const pdfPath = await pdf.path();
  assert.equal((await readFile(pdfPath!)).subarray(0, 5).toString(), "%PDF-");
  await mkdir(resolve(root, "output/pdf"), { recursive: true });
  await pdf.saveAs(resolve(root, "output/pdf/pdf-web-academica-clasica.pdf"));
  await expect(
    page.getByRole("status").filter({ hasText: "PDF generado:" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await expect(page.getByTitle("Vista previa paginada")).toBeVisible({
    timeout: 120000,
  });
  await page
    .getByRole("button", { name: "Cerrar ventana", exact: true })
    .click();
  const backup = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  const backupPath = await (await backup).path();
  const restored = (
    JSON.parse(await readFile(backupPath!, "utf8")) as { project: Project }
  ).project;
  assert.deepEqual(restored.content, fixture.content);
  assert.deepEqual(restored.scholarly, fixture.scholarly);
  await mkdir(resolve(root, "tmp/publicacion"), { recursive: true });
  await page.screenshot({
    path: resolve(
      root,
      "tmp/publicacion",
      remote ? "pages-publicado.png" : "pages-escritorio.png",
    ),
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "Sin desbordamiento móvil",
  );
  await page.screenshot({
    path: resolve(
      root,
      "tmp/publicacion",
      remote ? "pages-publicado-movil.png" : "pages-movil.png",
    ),
  });
  const generated: { name: string; ms: number }[] = [];
  if (!remote) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    async function openFixture(p: Project) {
      await page
        .getByRole("button", { name: "Mis documentos", exact: true })
        .click();
      await page.getByLabel("Importar copia editable").setInputFiles({
        name: "caso-web.memorias",
        mimeType: "application/json",
        buffer: Buffer.from(exportBackup(p)),
      });
      await page
        .getByRole("button", { name: `Abrir ${p.title}`, exact: true })
        .click();
      await expect(
        page.getByRole("textbox", { name: "Contenido del documento" }),
      ).toBeVisible();
    }
    async function savePdf(name: string) {
      const start = Date.now(),
        download = page.waitForEvent("download", { timeout: 150000 });
      await page
        .getByRole("button", { name: "Exportar PDF", exact: true })
        .click();
      const file = await Promise.race([
        download,
        page
          .getByRole("alert")
          .waitFor({ timeout: 150000 })
          .then(async () => {
            throw Error(
              (await page.getByRole("alert").allTextContents()).join(" "),
            );
          }),
      ]);
      await file.saveAs(resolve(root, "output/pdf", `pdf-web-${name}.pdf`));
      generated.push({ name, ms: Date.now() - start });
    }
    for (const [template, cover] of [
      ["tecnica-minimalista", "minimalista"],
      ["academica-moderna", "moderna"],
    ] as const) {
      const p = scholarlyFixture();
      p.title = `PDF web ${template}`;
      p.presentation = {
        templateId: template,
        coverId: cover,
        style: { numberStart: 7 },
      };
      await openFixture(p);
      await savePdf(template);
    }
    const horizontal = academicFixture(true);
    horizontal.title = "PDF web horizontal";
    horizontal.presentation.style = {
      ...horizontal.presentation.style,
      orientation: "landscape",
      tableStyle: "grid",
      numberPosition: "center",
      numberStart: 3,
      bodyFont: "Source Sans 3",
      headingFont: "Source Sans 3",
    };
    await openFixture(horizontal);
    await savePdf("horizontal");
    const long = stabilityFixture();
    long.title = "PDF web · cien capítulos ficticios";
    await openFixture(long);
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Cerrar ventana", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("cancelada");
    await savePdf("largo");
    const oversize = academicFixture();
    oversize.title = "PDF web · fila excesiva";
    oversize.content = {
      type: "doc",
      content: [
        {
          type: "academicBlock",
          attrs: {
            id: "tall-row",
            data: {
              kind: "table",
              title: "Ensayo ficticio",
              caption: "",
              header: true,
              cells: [
                ["A", "B", "C"],
                ["Texto ".repeat(300), "1", "2"],
              ],
              widths: [5, 45, 50],
              aligns: ["left", "left", "left"],
            },
          },
        },
      ],
    };
    await openFixture(oversize);
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("supera el alto", {
      timeout: 30000,
    });
    const broken = scholarlyFixture();
    broken.title = "PDF web · destino eliminado";
    broken.content.content = broken.content.content!.filter(
      (n) => n.attrs?.id !== "imagen",
    );
    await openFixture(broken);
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "destino se ha eliminado",
      { timeout: 30000 },
    );
    const stressed = scholarlyFixture();
    stressed.title = "PDF web · fórmulas y estilos";
    stressed.presentation.style = {
      bodyFont: "Source Sans 3",
      headingFont: "Libertinus Serif",
      h1SizePt: 26,
      titleColor: "#74283e",
      subtitleColor: "#74283e",
      tableStyle: "striped",
      numberStart: 1,
      numberPosition: "left",
      headerLeft: "Ensayo de estilos",
      headerRight: "Datos ficticios",
      footerLeft: "Control de calidad",
    };
    stressed.cover.logo = { ...tinyPng };
    stressed.content.content!.push(
      {
        type: "paragraph",
        attrs: { id: "mixed-math" },
        content: [
          {
            type: "text",
            text: "Fórmula mixta antes ",
            marks: [{ type: "bold" }],
          },
          {
            type: "inlineFormula",
            attrs: {
              id: "mixed-formula",
              data: {
                kind: "formula",
                latex: "\\mathcal{F}(x)=\\frac{1}{1+x^2}",
                display: false,
              },
            },
          },
          {
            type: "text",
            text: " después de la expresión, con texto suficiente para comprobar el ajuste de línea. ".repeat(
              4,
            ),
          },
        ],
      },
      {
        type: "academicBlock",
        attrs: {
          id: "matrix-formula",
          data: {
            kind: "formula",
            latex: "\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}",
            display: true,
          },
        },
      },
    );
    await openFixture(stressed);
    await savePdf("estilos");
    await writeFile(
      resolve(root, "output/pdf/pdf-web-rendimiento.json"),
      JSON.stringify({ generated, api, external, errors }, null, 2),
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(badResponses, []);
  assert.deepEqual(api, []);
  assert.deepEqual(external, []);
  console.log(
    JSON.stringify(
      {
        url: base,
        creation: true,
        persistence: true,
        academicBackup: true,
        pdfDownload: true,
        mobile: true,
        errors,
        badResponses,
        api,
        external,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  if (server)
    await new Promise<void>((done, fail) =>
      server!.close((error) => (error ? fail(error) : done())),
    );
}
