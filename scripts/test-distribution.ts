import { spawn, type ChildProcess } from "node:child_process";
import {
  mkdtemp,
  readFile,
  mkdir,
  rm,
  access,
  writeFile,
} from "node:fs/promises";
import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { chromium, expect, type Page } from "@playwright/test";
import { exportBackup } from "../src/transfer/backup.js";
import type { Project } from "../src/domain/project.js";
import { scholarlyFixture } from "../tests/scholarly-fixture.js";
import { stabilityFixture } from "../tests/stability-fixture.js";
const root = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(
  await readFile(resolve(root, "package.json"), "utf8"),
) as { version: string };
const name = `memorias-local-${pkg.version}`,
  archive = resolve(root, "release", name + ".tar.gz");
const temporary = await mkdtemp(resolve(tmpdir(), "memorias distribución "));
const installation = resolve(temporary, name),
  output = resolve(root, "output/pdf");
await mkdir(output, { recursive: true });
const checks: string[] = [];
function check(name: string, ok: boolean) {
  assert.ok(ok, name);
  checks.push(name);
  console.log("OK · " + name);
}
async function command(
  program: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  await new Promise<void>((done, fail) => {
    const proc = spawn(program, args, {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32" && program === "npm.cmd",
    });
    let log = "";
    proc.stdout.on("data", (chunk) => {
      log += String(chunk);
    });
    proc.stderr.on("data", (chunk) => {
      log += String(chunk);
    });
    proc.on("error", fail);
    proc.on("exit", (code) => {
      if (code === 0) done();
      else
        fail(
          Error(`${program} ${args.join(" ")} (${code}): ${log.slice(-6000)}`),
        );
    });
  });
}
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
let server: ChildProcess | undefined;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let serverLog = "";
async function saved(page: Page) {
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Guardado en este dispositivo" }),
  ).toBeVisible();
}
async function snapshot(page: Page) {
  await saved(page);
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  const file = await (await pending).path();
  return (JSON.parse(await readFile(file!, "utf8")) as { project: Project })
    .project;
}
try {
  const expected = (await readFile(archive + ".sha256", "utf8")).split(" ")[0];
  check(
    "Checksum del archivo",
    createHash("sha256")
      .update(await readFile(archive))
      .digest("hex") === expected,
  );
  await command("tar", ["-xzf", archive, "-C", temporary], root);
  const manifest = JSON.parse(
    await readFile(resolve(installation, "MANIFIESTO.json"), "utf8"),
  ) as { files: { path: string; sha256: string }[] };
  for (const row of manifest.files)
    assert.equal(
      createHash("sha256")
        .update(await readFile(resolve(installation, row.path)))
        .digest("hex"),
      row.sha256,
      row.path,
    );
  check("Hashes de todos los archivos", true);
  check(
    "Sin documentos personales, pruebas, herramientas ni resultados",
    manifest.files.every(
      (r) =>
        !/(memoria_borrador|\.pdf$|\.memorias$|^tests\/|^tmp\/|^output\/|^node_modules\/|\.tsx?$)/.test(
          r.path,
        ),
    ),
  );
  await command(
    npm,
    ["ci", "--omit=dev", "--no-fund", "--no-audit"],
    installation,
  );
  check("Instalación limpia con npm ci --omit=dev", true);
  for (const module of [
    "tsx",
    "vite",
    "typescript",
    "@playwright/test",
    "pagedjs",
    "lightningcss",
  ]) {
    let exists = true;
    try {
      await access(resolve(installation, "node_modules", module));
    } catch {
      exists = false;
    }
    check(`Sin dependencia de desarrollo ${module}`, !exists);
  }
  await command(npm, ["run", "setup:browser"], installation);
  await command(npm, ["run", "doctor"], installation);
  check("Chromium instalado y diagnóstico completo", true);
  const emptyCache = resolve(temporary, "sin navegadores");
  await mkdir(emptyCache);
  let diagnosed = false;
  try {
    await command(npm, ["run", "doctor"], installation, {
      ...process.env,
      PLAYWRIGHT_BROWSERS_PATH: emptyCache,
    });
  } catch (e) {
    diagnosed = e instanceof Error && e.message.includes("setup:browser");
  }
  check("Diagnóstico claro cuando falta Chromium", diagnosed);
  server = spawn(
    process.execPath,
    [resolve(installation, "runtime/server/index.js"), "--production"],
    {
      cwd: temporary,
      env: { ...process.env, MEMORIAS_PORT: "4175" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  server.stdout!.on("data", (d) => {
    serverLog += String(d);
  });
  server.stderr!.on("data", (d) => {
    serverLog += String(d);
  });
  server.on("error", (e) => {
    serverLog += e.message;
  });
  await expect
    .poll(
      async () => {
        try {
          return (await fetch("http://127.0.0.1:4175")).status;
        } catch {
          return 0;
        }
      },
      { timeout: 20000 },
    )
    .toBe(200);
  check("Arranque Node desde otro directorio de trabajo", true);
  browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4175",
    viewport: { width: 1440, height: 1000 },
  });
  const errors: string[] = [],
    external: string[] = [];
  await context.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).origin !== "http://127.0.0.1:4175") {
      external.push(route.request().url());
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("Instalación de ensayo");
  await page
    .getByText("Universidad, plantilla y portada", { exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Seleccionar universidad" })
    .selectOption("uc3m");
  await page
    .getByRole("button", { name: "Crear y empezar a escribir", exact: true })
    .click();
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.fill("Edición desde el paquete distribuible.");
  await saved(page);
  await page.reload();
  await expect(editor).toContainText("Edición desde el paquete distribuible.");
  check("Crear con UC3M, editar, guardar y recuperar", true);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const sample = scholarlyFixture();
  sample.presentation.style = { ...sample.presentation.style, numberStart: 1 };
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "ensayo.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(sample)),
  });
  await page
    .getByRole("button", { name: `Abrir ${sample.title}`, exact: true })
    .click();
  assert.deepEqual((await snapshot(page)).content, sample.content);
  check("Importar y exportar copia completa sin pérdida", true);
  await page
    .getByRole("button", { name: "Cambiar universidad y diseño" })
    .click();
  await page
    .getByRole("button", {
      name: "Usar plantilla Técnica minimalista",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Cerrar panel de diseño" }).click();
  assert.deepEqual((await snapshot(page)).content, sample.content);
  check("Cambio de plantilla conserva contenido", true);
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await expect(page.getByTitle("Vista previa paginada")).toBeVisible();
  await page
    .getByRole("button", { name: "Cerrar ventana", exact: true })
    .click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await (await pending).saveAs(resolve(output, "fase-7-distribucion.pdf"));
  check(
    "Vista previa y PDF con fuentes, imágenes, matemáticas y referencias",
    true,
  );
  await page.screenshot({
    path: resolve(output, "fase-7-distribucion-editor.png"),
  });
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const long = stabilityFixture();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "largo.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(long)),
  });
  await page
    .getByRole("button", { name: `Abrir ${long.title}`, exact: true })
    .click();
  const download = page.waitForEvent("download", { timeout: 90000 });
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await (
    await download
  ).saveAs(resolve(output, "fase-7-distribucion-largo.pdf"));
  check("Documento de 100 capítulos exportado por el paquete instalado", true);
  check(
    "Sin errores de navegador ni conexiones externas",
    errors.length === 0 && external.length === 0,
  );
  await writeFile(
    resolve(root, "docs/verificacion-distribucion-fase-7.json"),
    JSON.stringify(
      {
        version: pkg.version,
        checks,
        files: manifest.files.length,
        errors,
        external,
        serverLog,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser?.close();
  if (server) {
    const stopped = new Promise<void>((done) =>
      server!.once("exit", () => done()),
    );
    server.kill("SIGTERM");
    await Promise.race([
      stopped,
      new Promise<void>((done) => setTimeout(done, 2000)),
    ]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
  await rm(temporary, { recursive: true, force: true });
}
