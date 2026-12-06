import { resolve } from "node:path";
import { tmpdir } from "node:os";
import { stabilityFixture } from "../stability-fixture.js";
const out = resolve("output/pdf");
import { test, expect, chromium, type Page } from "@playwright/test";
import { readFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { scholarlyFixture } from "../scholarly-fixture.js";
import { exportBackup } from "../../src/transfer/backup.js";
import type { Project } from "../../src/domain/project.js";
async function saved(page: Page) {
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
}
async function open(page: Page, p = scholarlyFixture()) {
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "estabilidad.memorias",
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

test("Cortar y pegar el documento completo conserva elementos, IDs y referencias", async ({
  page,
}) => {
  const fixture = scholarlyFixture();
  for (const n of fixture.content.content ?? [])
    if (n.type === "paragraph" || n.type === "heading")
      n.attrs = { ...n.attrs, textAlign: null };
  const p = await open(page, fixture),
    editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.press("ControlOrMeta+a");
  const transfer = await editor.evaluateHandle((el) => {
    const clipboardData = new DataTransfer();
    el.dispatchEvent(
      new ClipboardEvent("cut", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
    return clipboardData;
  });
  await editor.evaluate((el, data) => {
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, transfer);
  const restored = await snapshot(page);
  expect(restored.content).toEqual(p.content);
  expect(restored.scholarly).toEqual(p.scholarly);
  await expect(
    page.getByRole("button", { name: "Editar gráfica", exact: true }),
  ).toHaveCount(3);
});

test("Copiar remapea destinos internos y conserva las fichas; un fragmento inválido no modifica el borrador", async ({
  page,
}) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.press("ControlOrMeta+a");
  const transfer = await editor.evaluateHandle((el) => {
    const clipboardData = new DataTransfer();
    el.dispatchEvent(
      new ClipboardEvent("copy", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
    return clipboardData;
  });
  await editor.press("ArrowRight");
  await editor.press("End");
  await editor.press("Enter");
  await editor.evaluate((el, data) => {
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, transfer);
  await expect(
    page.getByRole("button", { name: "Editar gráfica", exact: true }),
  ).toHaveCount(6);
  const p = await snapshot(page),
    nodes = p.content.content!,
    clones = nodes.filter((n) => n.attrs?.data?.kind === "image");
  expect(clones).toHaveLength(4);
  expect(new Set(clones.map((n) => n.attrs?.id)).size).toBe(4);
  const all = JSON.stringify(p.content);
  expect(all).not.toContain("missing-");
  expect(p.scholarly.references).toHaveLength(2);
  const cross = nodes
    .flatMap((n) => n.content ?? [])
    .filter((n) => n.type === "crossReference");
  expect(cross[3]!.attrs!.targetId).toBe(clones[2]!.attrs!.id);
  await editor.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData(
      "application/x-memorias-fragment+json",
      '{"format":"unknown"}',
    );
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
  });
  await expect(page.getByRole("alert")).toContainText("no es compatible");
  expect((await snapshot(page)).content).toEqual(p.content);
  await page.getByRole("button", { name: "Cerrar aviso", exact: true }).click();
  await page.reload();
  expect((await snapshot(page)).content).toEqual(p.content);
});

test("Documento largo: edición, reinicio del navegador, copia independiente y dos exportaciones PDF", async ({
  browserName,
}) => {
  test.setTimeout(180_000);
  expect(browserName).toBe("chromium");
  const dir = await mkdtemp(resolve(tmpdir(), "memorias-estabilidad-"));
  await mkdir(out, { recursive: true });
  let context = await chromium.launchPersistentContext(dir, {
    headless: true,
    baseURL: "http://127.0.0.1:4174",
  });
  const errors: string[] = [],
    external: string[] = [];
  const start = Date.now();
  try {
    let page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await context.route(/^https?:\/\//, (route) => {
      if (new URL(route.request().url()).hostname !== "127.0.0.1") {
        external.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    const fixture = stabilityFixture();
    await open(page, fixture);
    const loaded = Date.now();
    const editor = page.getByRole("textbox", {
      name: "Contenido del documento",
    });
    await editor.press("ControlOrMeta+a");
    await editor.press("ArrowRight");
    await editor.press("End");
    await editor.press("Enter");
    await editor.pressSequentially("EDICIÓN-FINAL-PERSISTIDA", { delay: 0 });
    const before = await snapshot(page);
    const edited = Date.now();
    expect(JSON.stringify(before.content)).toContain(
      "EDICIÓN-FINAL-PERSISTIDA",
    );
    await context.close();
    context = await chromium.launchPersistentContext(dir, {
      headless: true,
      baseURL: "http://127.0.0.1:4174",
    });
    page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await page
      .getByRole("button", { name: `Abrir ${fixture.title}`, exact: true })
      .click();
    expect((await snapshot(page)).content).toEqual(before.content);
    expect((await snapshot(page)).scholarly).toEqual(before.scholarly);
    const reopened = Date.now();
    const pdfTimes: number[] = [];
    for (const [id, name] of [
      ["academica-clasica", "Académica clásica"],
      ["tecnica-minimalista", "Técnica minimalista"],
    ]) {
      await page
        .getByRole("button", { name: "Universidad y diseño" })
        .click();
      await page
        .getByRole("button", { name: `Usar plantilla ${name}`, exact: true })
        .click();
      await page
        .getByRole("button", { name: "Cerrar panel de diseño" })
        .click();
      const t = Date.now(),
        download = page.waitForEvent("download");
      await page
        .getByRole("button", { name: "Exportar PDF", exact: true })
        .click();
      await (await download).saveAs(resolve(out, `fase-6-largo-${id}.pdf`));
      pdfTimes.push(Date.now() - t);
      await expect(
        page.getByRole("status").filter({ hasText: "PDF generado:" }),
      ).toContainText("límite orientativo");
      expect((await snapshot(page)).content).toEqual(before.content);
    }
    await page
      .getByRole("button", { name: "Mis documentos", exact: true })
      .click();
    await page.getByLabel("Importar copia editable").setInputFiles({
      name: "largo.memorias",
      mimeType: "application/json",
      buffer: Buffer.from(exportBackup(before)),
    });
    await expect(
      page.getByRole("button", { name: `Abrir ${fixture.title}`, exact: true }),
    ).toHaveCount(2);
    await page
      .getByRole("button", { name: `Abrir ${fixture.title}`, exact: true })
      .first()
      .click();
    const copied = await snapshot(page);
    expect(copied.id).not.toBe(before.id);
    expect(copied.content).toEqual(before.content);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    await writeFile(
      resolve(out, "fase-6-rendimiento.json"),
      JSON.stringify(
        {
          bytes: Buffer.byteLength(exportBackup(before)),
          chapters: 100,
          paragraphs: 400,
          tableRows: 720,
          loadMs: loaded - start,
          editAndBackupMs: edited - loaded,
          restartMs: reopened - edited,
          pdfMs: pdfTimes,
          errors,
          external,
        },
        null,
        2,
      ),
    );
  } finally {
    await context.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("Una edición durante la decodificación del pegado se conserva y permite reintentar", async ({
  page,
}) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.press("ControlOrMeta+a");
  const transfer = await editor.evaluateHandle((el) => {
    const clipboardData = new DataTransfer();
    el.dispatchEvent(
      new ClipboardEvent("copy", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      }),
    );
    return clipboardData;
  });
  await page.evaluate(() => {
    const original = window.createImageBitmap.bind(window);
    const state = window as typeof window & {
      releasePaste?: () => void;
      pasteStarted?: boolean;
    };
    const gate = new Promise<void>((resolve) => {
      state.releasePaste = resolve;
    });
    window.createImageBitmap = (async (
      ...args: Parameters<typeof createImageBitmap>
    ) => {
      state.pasteStarted = true;
      await gate;
      return original(...args);
    }) as typeof createImageBitmap;
  });
  await editor.evaluate((el, data) => {
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, transfer);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as typeof window & { pasteStarted?: boolean }).pasteStarted,
      ),
    )
    .toBe(true);
  await editor.press("ArrowRight");
  await editor.press("End");
  await editor.pressSequentially(" CAMBIO-POSTERIOR");
  await page.evaluate(() =>
    (window as typeof window & { releasePaste?: () => void }).releasePaste!(),
  );
  await expect(page.getByRole("alert")).toContainText("cambió mientras");
  const before = await snapshot(page);
  expect(JSON.stringify(before.content)).toContain("CAMBIO-POSTERIOR");
  await expect(
    page.getByRole("button", { name: "Editar gráfica", exact: true }),
  ).toHaveCount(3);
  await page.getByRole("button", { name: "Cerrar aviso", exact: true }).click();
  await editor.press("ControlOrMeta+a");
  await editor.evaluate((el, data) => {
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, transfer);
  await expect(editor).not.toContainText("CAMBIO-POSTERIOR");
  await saved(page);
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  expect(JSON.stringify((await snapshot(page)).content)).toContain(
    "CAMBIO-POSTERIOR",
  );
});
