import { test, expect, type Page } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { TEMPLATES, COVERS } from "../../src/templates/catalog.js";
import { UNIVERSITIES } from "../../src/institutions/catalog.js";
import { phase2Fixture } from "../phase2-fixture.js";
import { exportBackup } from "../../src/transfer/backup.js";
import type { Project } from "../../src/domain/project.js";
const base = "http://127.0.0.1:4174";
const saved = (page: Page) =>
  expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
async function importProject(page: Page, project = phase2Fixture()) {
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "prueba.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(project)),
  });
  await page
    .getByRole("button", { name: `Abrir ${project.title}`, exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
}
async function snapshot(page: Page): Promise<Project> {
  await saved(page);
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  const path = await (await downloading).path();
  return (JSON.parse(await readFile(path!, "utf8")) as { project: Project })
    .project;
}
async function storedProject(page: Page): Promise<Project> {
  await saved(page);
  return page.evaluate(
    () =>
      new Promise<Project>((resolve, reject) => {
        const id = location.hash.split("/").at(-1)!;
        const opening = indexedDB.open("memorias-local");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const request = db
            .transaction("documents")
            .objectStore("documents")
            .get(id);
          request.onsuccess = () => {
            db.close();
            resolve(request.result as Project);
          };
          request.onerror = () => {
            db.close();
            reject(request.error);
          };
        };
      }),
  );
}
async function design(page: Page) {
  const button = page.getByRole("button", {
    name: "Universidad y diseño",
  });
  if ((await button.getAttribute("aria-expanded")) !== "true")
    await button.click();
}

test("Crear eligiendo universidad, plantilla y portada; seis universidades disponibles", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("Documento configurado");
  // Un único campo con sugerencias de las universidades del catálogo.
  const suggestions = page.locator("#university-suggestions option");
  await expect(suggestions).toHaveCount(UNIVERSITIES.length);
  for (const u of UNIVERSITIES)
    await expect(
      page.locator(`#university-suggestions option[value="${u.name}"]`),
    ).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Universidad o institución" })
    .fill("Universidad Autónoma de Madrid");
  await page
    .getByRole("button", { name: "Usar plantilla Académica moderna" })
    .click();
  await page
    .getByRole("button", { name: "Usar portada Minimalista", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Crear y empezar a escribir" })
    .click();
  await expect(page.locator(".workspace")).toHaveAttribute(
    "data-template",
    "academica-moderna",
  );
  await design(page);
  await expect(
    page.getByRole("combobox", { name: "Seleccionar universidad" }),
  ).toHaveValue("uam");
  await expect(
    page.getByRole("button", { name: "Usar portada Minimalista", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const data = await snapshot(page);
  expect(data.cover.institution).toBe("Universidad Autónoma de Madrid");
  expect(data.presentation).toEqual({
    templateId: "academica-moderna",
    coverId: "minimalista",
  });
});

test("Cambiar las tres plantillas, las tres portadas y las seis universidades conserva el contenido y la edición", async ({
  page,
}) => {
  await importProject(page);
  const before = await snapshot(page);
  await design(page);
  for (const t of TEMPLATES) {
    await page
      .getByRole("button", { name: `Usar plantilla ${t.name}` })
      .click();
    await expect(page.locator(".workspace")).toHaveAttribute(
      "data-template",
      t.id,
    );
    const data = await storedProject(page);
    expect(data.content).toEqual(before.content);
    expect(data.cover).toEqual(before.cover);
    expect(data.presentation.coverId).toBe(before.presentation.coverId);
  }
  for (const c of COVERS) {
    await page
      .getByRole("button", { name: `Usar portada ${c.name}`, exact: true })
      .click();
    const data = await storedProject(page);
    expect(data.content).toEqual(before.content);
    expect(data.presentation.templateId).toBe("academica-moderna");
    expect(data.presentation.coverId).toBe(c.id);
  }
  for (const u of UNIVERSITIES) {
    await page
      .getByRole("combobox", { name: "Seleccionar universidad" })
      .selectOption(u.id);
    const data = await storedProject(page);
    expect(data.content).toEqual(before.content);
    expect(data.cover.author).toBe(before.cover.author);
    expect(data.presentation).toEqual({
      templateId: "academica-moderna",
      coverId: "moderna",
    });
  }
  await page
    .getByRole("button", { name: "Usar plantilla Técnica minimalista" })
    .click();
  expect((await storedProject(page)).presentation.templateId).toBe(
    "tecnica-minimalista",
  );
  await page.reload();
  await design(page);
  await expect(
    page.getByRole("combobox", { name: "Seleccionar universidad" }),
  ).toHaveValue("uah");
  await expect(
    page.getByRole("button", { name: "Usar plantilla Técnica minimalista" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect((await snapshot(page)).content).toEqual(before.content);
  await page.getByRole("button", { name: "Cerrar panel de diseño" }).click();
  await expect(
    page
      .getByRole("textbox", { name: "Contenido del documento" })
      .locator("p")
      .first(),
  ).toHaveCSS("font-family", /Source Sans 3/);
  await page.getByRole("button", { name: "Añadir apartado" }).click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("Nuevo apartado");
  await saved(page);
});

test("Logo local, copias y PDF de las tres plantillas sin conexiones externas", async ({
  page,
  context,
  browser,
}) => {
  const external: string[] = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (
      !url.startsWith(base) &&
      !url.startsWith("blob:") &&
      !url.startsWith("data:")
    ) {
      external.push(url);
      return route.abort();
    }
    return route.continue();
  });
  const logoPage = await browser.newPage({
    viewport: { width: 180, height: 120 },
  });
  await logoPage.setContent(
    '<body style="margin:0;background:white"><div style="color:#233f66;font:700 44px Georgia;text-align:center;padding-top:15px">M</div><div style="font:12px Arial;text-align:center;color:#233f66">LOGO DE PRUEBA</div>',
  );
  const logo = await logoPage.screenshot();
  await logoPage.close();
  await importProject(page);
  const before = await snapshot(page);
  await design(page);
  await page
    .getByRole("combobox", { name: "Seleccionar universidad" })
    .selectOption("uc3m");
  await page.getByLabel("Archivo de logotipo").setInputFiles({
    name: "logo-demostrativo.png",
    mimeType: "image/png",
    buffer: logo,
  });
  await expect(page.getByAltText("Logotipo de portada cargado")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sustituir logotipo" }),
  ).toBeEnabled();
  await saved(page);
  const withLogo = await snapshot(page);
  expect(withLogo.cover.logo?.dataUrl).toMatch(/^data:image\/png;base64,/);
  await mkdir(resolve("output/pdf"), { recursive: true });
  for (let i = 0; i < TEMPLATES.length; i++) {
    const t = TEMPLATES[i]!;
    const c = COVERS[i]!;
    await page
      .getByRole("button", { name: `Usar plantilla ${t.name}` })
      .click();
    await page
      .getByRole("button", { name: `Usar portada ${c.name}`, exact: true })
      .click();
    await saved(page);
    const current = await snapshot(page);
    expect(current.content).toEqual(before.content);
    expect(current.cover.logo).toEqual(withLogo.cover.logo);
    const downloading = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Exportar PDF", exact: true })
      .click();
    await (await downloading).saveAs(resolve(`output/pdf/fase-2-${t.id}.pdf`));
    await page.locator(".writing-scroll").evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.screenshot({
      path: `output/pdf/fase-2-${t.id}.png`,
      fullPage: true,
    });
  }
  const final = await snapshot(page);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "copia-con-logo.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(final)),
  });
  await expect(
    page.getByRole("button", { name: `Abrir ${final.title}`, exact: true }),
  ).toHaveCount(2);
  await page
    .getByRole("button", { name: `Abrir ${final.title}`, exact: true })
    .last()
    .click();
  const restored = await snapshot(page);
  expect(restored.content).toEqual(final.content);
  expect(restored.presentation).toEqual(final.presentation);
  expect(restored.cover.logo).toEqual(final.cover.logo);
  await page.reload();
  await design(page);
  await expect(page.getByAltText("Logotipo de portada cargado")).toBeVisible();
  expect(external).toEqual([]);
  await mkdir(resolve("tmp/pdfs/fase-2-matrix"), { recursive: true });
  const token = await page.evaluate(
    async () =>
      ((await (await fetch("/api/session")).json()) as { token: string }).token,
  );
  for (const t of TEMPLATES)
    for (const c of COVERS) {
      if (TEMPLATES.indexOf(t) === COVERS.indexOf(c)) continue;
      const response = await page.request.post("/api/pdf", {
        headers: { Origin: base, "X-Memorias-Token": token },
        data: { ...final, presentation: { templateId: t.id, coverId: c.id } },
      });
      expect(response.status(), `${t.name} / ${c.name}`).toBe(200);
      await writeFile(
        resolve(`tmp/pdfs/fase-2-matrix/${t.id}-${c.id}.pdf`),
        await response.body(),
      );
    }
});

test("Las copias de fase 1 se recuperan sin perder formato y se pueden guardar con el nuevo esquema", async ({
  page,
}) => {
  const p = phase2Fixture();
  const old = {
    schemaVersion: 2,
    id: p.id,
    revision: 0,
    title: "Copia antigua recuperada",
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    deletedAt: null,
    content: p.content,
    cover: {
      institution: "Nombre personalizado anterior",
      school: p.cover.school,
      author: p.cover.author,
      tutor: p.cover.tutor,
      subtitle: p.cover.subtitle,
      date: p.cover.date,
    },
  };
  await page.goto("/");
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "fase-1.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "memorias-project",
        formatVersion: 1,
        project: old,
      }),
    ),
  });
  await page
    .getByRole("button", {
      name: "Abrir Copia antigua recuperada",
      exact: true,
    })
    .click();
  await design(page);
  await page
    .getByRole("button", { name: "Usar plantilla Académica moderna" })
    .click();
  const data = await snapshot(page);
  expect(data.schemaVersion).toBe(6);
  expect(data.content).toEqual(old.content);
  expect(data.cover.institution).toBe(old.cover.institution);
  expect(data.createdAt).toBe(old.createdAt);
});

test("Un logo inválido o una copia dañada no sustituyen el documento", async ({
  page,
}) => {
  await importProject(page);
  await design(page);
  await page.getByLabel("Archivo de logotipo").setInputFiles({
    name: "peligroso.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("<svg><script>alert(1)</script></svg>"),
  });
  await expect(page.getByRole("alert")).toContainText("PNG, JPEG o WebP");
  await expect(page.getByAltText("Logotipo de portada cargado")).toHaveCount(0);
  expect((await snapshot(page)).content).toEqual(phase2Fixture().content);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  const broken = phase2Fixture();
  const bytes = Buffer.alloc(40);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.write("IHDR", 12);
  bytes.writeUInt32BE(1, 16);
  bytes.writeUInt32BE(1, 20);
  broken.cover.logo = {
    name: "dañado.png",
    dataUrl: `data:image/png;base64,${bytes.toString("base64")}`,
  };
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "dañado.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(exportBackup(broken)),
  });
  await expect(page.getByRole("alert")).toContainText(
    "imagen de la copia está dañada",
  );
  await expect(
    page.getByRole("button", { name: `Abrir ${broken.title}`, exact: true }),
  ).toHaveCount(1);
});

test("Pantalla estrecha: escoger diseño y guardar sin desbordamiento", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await importProject(page);
  await design(page);
  await page
    .getByRole("button", { name: "Usar plantilla Académica moderna" })
    .click();
  await page
    .getByRole("button", { name: "Usar portada Moderna", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Seleccionar universidad" })
    .selectOption("upm");
  await saved(page);
  await page.screenshot({
    path: "output/pdf/fase-2-movil.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Cerrar panel de diseño" }).click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("FIN-FASE-2");
});
