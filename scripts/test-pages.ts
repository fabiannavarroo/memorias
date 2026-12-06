import { createServer, type Server } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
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
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url()}`);
  });
  await page.goto(base);
  await expect(page.getByLabel("Información de la versión web")).toBeVisible();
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
      .filter({ hasText: "Guardado en este dispositivo" }),
  ).toBeVisible();
  await page.reload();
  await expect(editor).toContainText("Edición guardada en la web");
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const fixture = scholarlyFixture();
  await page
    .getByLabel("Importar copia editable")
    .setInputFiles({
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
  for (const name of ["Vista previa", "Exportar PDF"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "PDF en la aplicación local",
        exact: true,
      }),
    ).toBeVisible();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Descargar copia editable", exact: true })
      .click();
    const path = await (await download).path();
    const restored = (
      JSON.parse(await readFile(path!, "utf8")) as { project: Project }
    ).project;
    assert.deepEqual(restored.content, fixture.content);
    assert.deepEqual(restored.scholarly, fixture.scholarly);
    await expect(
      page
        .getByRole("link", { name: "Descargar aplicación local", exact: true })
        .last(),
    ).toHaveAttribute(
      "href",
      "https://github.com/fabiannavarroo/memorias/releases/latest",
    );
    await page
      .getByRole("button", { name: "Cerrar ventana", exact: true })
      .click();
  }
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
        pdfGuidance: true,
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
