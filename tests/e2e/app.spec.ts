import { test, expect, chromium, type Page } from "@playwright/test";
import { mkdtemp, readFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createProject } from "../../src/domain/project.js";
const base = "http://127.0.0.1:4174";
async function create(page: Page, title = "Memoria de prueba") {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Título del documento" }).fill(title);
  await page
    .getByRole("textbox", { name: "Autor o autores" })
    .fill("Alex Ejemplo · persona ficticia");
  await page
    .getByRole("combobox", { name: "Universidad o institución" })
    .fill("Institución ficticia de pruebas");
  await page
    .getByRole("button", { name: "Crear y empezar a escribir" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
}
const saved = (page: Page) =>
  expect(
    page
      .getByRole("status")
      .filter({ hasText: /Guardado en este (ordenador|navegador)/ }),
  ).toBeVisible();
async function menu(page: Page, title: string) {
  await page.getByLabel(`Opciones de ${title}`, { exact: true }).click();
}

test("Crear, formato visual, guardar, recargar, volver al panel y buscar", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  const content = page.getByRole("textbox", {
    name: "Contenido del documento",
  });
  await content.fill("Introducción");
  await content.press("ControlOrMeta+a");
  await page
    .getByRole("combobox", { name: "Estilo de párrafo" })
    .selectOption("1");
  await expect(content).toBeFocused();
  await expect(content.locator("h1")).toHaveText("Introducción");
  await expect(
    page.getByRole("navigation", { name: "Apartados del documento" }),
  ).toContainText("Introducción");
  await content.press("ArrowRight");
  await content.press("Enter");
  await page
    .getByRole("combobox", { name: "Estilo de párrafo" })
    .selectOption("0");
  await expect(content).toBeFocused();
  await page.getByRole("button", { name: "Negrita", exact: true }).click();
  await page.keyboard.insertText("Texto con á, é, ñ y formato.");
  await page.getByRole("button", { name: "Negrita", exact: true }).click();
  await expect(content.locator("h1")).toHaveText("Introducción");
  await saved(page);
  await page.reload();
  await expect(content.locator("h1")).toHaveText("Introducción");
  await expect(content.locator("strong")).toHaveText(
    "Texto con á, é, ñ y formato.",
  );
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Buscar documentos" })
    .fill("Memoria de prueba");
  await expect(
    page.getByRole("button", { name: "Abrir Memoria de prueba", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Buscar documentos" })
    .fill("Sin coincidencias");
  await expect(
    page.getByRole("heading", { name: "No hay coincidencias" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("Renombrar, duplicar, confirmar papelera y recuperar el contenido", async ({
  page,
}) => {
  await create(page, "Trabajo original");
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Contenido que debe sobrevivir a la papelera.");
  await saved(page);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await menu(page, "Trabajo original");
  await page.getByRole("button", { name: "Renombrar", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("Trabajo renombrado");
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await menu(page, "Trabajo renombrado");
  await page.getByRole("button", { name: "Duplicar", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Abrir Trabajo renombrado (copia)",
      exact: true,
    }),
  ).toBeVisible();
  await menu(page, "Trabajo renombrado");
  await page
    .getByRole("button", { name: "Mover a la papelera", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancelar" })
    .click();
  await expect(
    page.getByRole("button", { name: "Abrir Trabajo renombrado", exact: true }),
  ).toBeVisible();
  await menu(page, "Trabajo renombrado");
  await page
    .getByRole("button", { name: "Mover a la papelera", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Mover a la papelera", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("navigation", { name: "Biblioteca" })
    .getByRole("button", { name: /^Papelera/ })
    .click();
  // En la papelera, «Restaurar» está a la vista en la tarjeta.
  await page.getByRole("button", { name: "Restaurar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Documento recuperado");
  await page.getByRole("button", { name: "Mis documentos" }).click();
  await page
    .getByRole("button", { name: "Abrir Trabajo renombrado", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("sobrevivir a la papelera");
});

test("Guardar copia, importar sin reemplazar e impedir copias inválidas", async ({
  page,
}, testInfo) => {
  await create(page, "Copia de seguridad");
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Edición recuperable desde un archivo.");
  await saved(page);
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  const file = await download;
  const backupPath = testInfo.outputPath("proyecto.memorias");
  await file.saveAs(backupPath);
  const data = JSON.parse(await readFile(backupPath, "utf8")) as {
    project: { id: string; content: unknown };
  };
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await page.getByLabel("Importar copia editable").setInputFiles(backupPath);
  await expect(
    page.getByRole("button", { name: "Abrir Copia de seguridad", exact: true }),
  ).toHaveCount(2);
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "incorrecto.memorias",
    mimeType: "application/json",
    buffer: Buffer.from('{"format":"invalido"}'),
  });
  await expect(page.getByRole("alert")).toContainText("compatible");
  await expect(
    page.getByRole("button", { name: "Abrir Copia de seguridad", exact: true }),
  ).toHaveCount(2);
  const unsafe = JSON.parse(await readFile(backupPath, "utf8")) as {
    project: { content: unknown };
  };
  unsafe.project.content = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "X",
            marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
          },
        ],
      },
    ],
  };
  await page.getByLabel("Importar copia editable").setInputFiles({
    name: "manipulado.memorias",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(unsafe)),
  });
  await expect(page.getByRole("alert")).toContainText("datos no permitidos");
  expect(data.project.id).toBeTruthy();
});

test("Guardado tras cerrar y volver a abrir el navegador", async () => {
  const profile = await mkdtemp(resolve(tmpdir(), "memorias-e2e-"));
  let context = await chromium.launchPersistentContext(profile, {
    baseURL: base,
    headless: true,
  });
  try {
    let page = context.pages()[0] ?? (await context.newPage());
    await create(page, "Sesión recuperada");
    await page
      .getByRole("textbox", { name: "Contenido del documento" })
      .fill("Este texto persiste tras cerrar el navegador.");
    await saved(page);
    const url = page.url();
    await context.close();
    context = await chromium.launchPersistentContext(profile, {
      baseURL: base,
      headless: true,
    });
    page = context.pages()[0] ?? (await context.newPage());
    await page.goto(url);
    await expect(
      page.getByRole("textbox", { name: "Contenido del documento" }),
    ).toContainText("persiste tras cerrar");
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
  }
});

test("Un error de cuota permite descargar la edición y reintentar sin perderla", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      if (localStorage.getItem("simulate-quota") === "yes")
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      return original.apply(this, args);
    };
  });
  await create(page, "Protección de guardado");
  await page.evaluate(() => localStorage.setItem("simulate-quota", "yes"));
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Cambios que siguen abiertos aunque falle el almacenamiento.");
  await expect(page.getByRole("alert")).toContainText("No queda espacio");
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar copia editable", exact: true })
    .click();
  const path = await (await download).path();
  expect(await readFile(path!, "utf8")).toContain(
    "aunque falle el almacenamiento",
  );
  await page.evaluate(() => localStorage.removeItem("simulate-quota"));
  await page.getByRole("button", { name: "Reintentar guardado" }).click();
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("aunque falle el almacenamiento");
});

test("Dos pestañas no sobrescriben silenciosamente los cambios de la otra", async ({
  page,
  context,
}) => {
  await create(page, "Edición en dos pestañas");
  const second = await context.newPage();
  await second.goto(page.url());
  await expect(
    second.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Versión guardada desde la primera pestaña.");
  await saved(page);
  await second
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Versión que debe protegerse en la segunda.");
  await expect(second.getByRole("alert")).toContainText("otra pestaña");
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("primera pestaña");
});

test("Formato de listas, enlaces, deshacer y saltos de página", async ({
  page,
}) => {
  await create(page, "Herramientas de texto");
  const content = page.getByRole("textbox", {
    name: "Contenido del documento",
  });
  await content.fill("Elemento de una lista");
  await page
    .getByRole("button", { name: "Lista numerada", exact: true })
    .click();
  await expect(content.locator("ol")).toContainText("Elemento");
  await saved(page);
  await page.reload();
  await expect(content.locator("ol")).toContainText("Elemento");
  await page
    .getByRole("button", { name: "Lista numerada", exact: true })
    .click();
  await content.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Añadir o editar enlace" }).click();
  await page
    .getByRole("textbox", { name: "Dirección del enlace" })
    .fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Guardar enlace" }).click();
  await expect(page.getByRole("alert")).toContainText("https://");
  await page
    .getByRole("textbox", { name: "Dirección del enlace" })
    .fill("https://example.org");
  await page.getByRole("button", { name: "Guardar enlace" }).click();
  await expect(content.locator("a")).toHaveAttribute(
    "href",
    "https://example.org",
  );
  await page.getByRole("button", { name: "Deshacer", exact: true }).click();
  await expect(content.locator("a")).toHaveCount(0);
  await page.getByRole("button", { name: "Rehacer", exact: true }).click();
  await expect(content.locator("a")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await saved(page);
  await content.press("ControlOrMeta+a");
  await content.press("ArrowRight");
  await page.getByRole("button", { name: "Salto de página", exact: true }).click();
  await expect(content.locator("[data-page-break]")).toHaveCount(1);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(content.locator("[data-page-break]")).toHaveCount(1);
  await expect(content.locator("a")).toHaveAttribute(
    "href",
    "https://example.org",
  );
});

test("El pegado descarta scripts, estilos y recursos remotos", async ({
  page,
}) => {
  const remote: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith("data:"))
      remote.push(r.url());
  });
  await create(page, "Pegado seguro");
  const content = page.getByRole("textbox", {
    name: "Contenido del documento",
  });
  await content.focus();
  await content.evaluate((element) => {
    const data = new DataTransfer();
    data.setData("text/plain", "Texto pegado");
    data.setData(
      "text/html",
      '<p onclick="window.injected=true" style="background:url(https://example.org/track)"><b>Texto pegado</b><script>window.injected=true</script><img src="https://example.org/track"><a href="javascript:alert(1)">Enlace</a></p>',
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  await expect(content.locator("strong")).toHaveText("Texto pegado");
  await expect(content.locator("script,img")).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(content).toContainText("Texto pegado");
  expect(remote).toEqual([]);
});

test("Sin red externa: crear, guardar, recuperar y exportar PDF real de varias páginas", async ({
  page,
  context,
}) => {
  const remote: string[] = [];
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (
      !url.startsWith(base) &&
      !url.startsWith("data:") &&
      !url.startsWith("blob:")
    ) {
      remote.push(url);
      return route.abort();
    }
    return route.continue();
  });
  const apiLogs: { status: number }[] = [];
  page.on("response", (r) => {
    if (r.url().endsWith("/api/pdf")) apiLogs.push({ status: r.status() });
  });
  await create(page, "Memoria de validación · Fase 1");
  await page
    .getByRole("textbox", { name: "Facultad o escuela" })
    .fill("Escuela ficticia de demostración");
  await page
    .getByRole("textbox", { name: "Subtítulo", exact: true })
    .fill("Prueba funcional con contenido demostrativo");
  const content = page.getByRole("textbox", {
    name: "Contenido del documento",
  });
  await content.fill("Introducción de la memoria");
  await content.press("ControlOrMeta+a");
  await page
    .getByRole("combobox", { name: "Estilo de párrafo" })
    .selectOption("1");
  await expect(content).toBeFocused();
  await content.press("ArrowRight");
  await content.press("Enter");
  await page
    .getByRole("combobox", { name: "Estilo de párrafo" })
    .selectOption("0");
  await expect(content).toBeFocused();
  const paragraph =
    "Texto exclusivamente demostrativo. La aplicación guarda el contenido en este dispositivo y conserva los caracteres españoles: á, é, í, ó, ú, ü, ñ. Este párrafo comprueba la continuidad entre páginas y la exportación de una memoria con contenido seleccionable. ";
  for (let i = 1; i <= 18; i++) {
    await page.keyboard.insertText(`Párrafo ${i}. ${paragraph.repeat(2)}`);
    await content.press("Enter");
  }
  await page.keyboard.insertText("FIN-DE-MEMORIA-FASE-1");
  await saved(page);
  await mkdir(resolve("output/pdf"), { recursive: true });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  const pdf = await download;
  await pdf.saveAs(resolve("output/pdf/fase-1-flujo.pdf"));
  expect(
    (await readFile(resolve("output/pdf/fase-1-flujo.pdf")))
      .subarray(0, 5)
      .toString(),
  ).toBe("%PDF-");
  expect(apiLogs).toEqual([{ status: 200 }]);
  await expect(
    page.getByRole("navigation", { name: "Apartados del documento" }),
  ).toContainText("Introducción de la memoria");
  await page.locator(".writing-scroll").evaluate((element) => {
    element.scrollTop = 0;
  });
  await page.screenshot({
    path: "output/pdf/fase-1-editor.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await expect(page.getByTitle("Vista previa paginada")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await page.getByRole("button", { name: "Cerrar ventana" }).click();
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Abrir Memoria de validación · Fase 1",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "output/pdf/fase-1-biblioteca.png",
    fullPage: true,
  });
  await page.reload();
  await page
    .getByRole("button", {
      name: "Abrir Memoria de validación · Fase 1",
      exact: true,
    })
    .click();
  await expect(content).toContainText("FIN-DE-MEMORIA-FASE-1");
  expect(remote).toEqual([]);
});

test("Pantalla pequeña: crear, editar, guardar y recuperar sin desbordar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await create(page, "Documento móvil");
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Edición básica desde una pantalla pequeña.");
  await saved(page);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("pantalla pequeña");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "output/pdf/fase-1-movil.png",
    fullPage: true,
  });
});

test("El servicio local rechaza origen ajeno, sesión inválida y contenido manipulado", async ({
  request,
}) => {
  const project = createProject("Prueba del servicio");
  const session = await request.get("/api/session");
  const { token } = (await session.json()) as { token: string };
  expect(
    (
      await request.post("/api/pdf", {
        headers: { Origin: "https://example.org", "X-Memorias-Token": token },
        data: project,
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/pdf", {
        headers: { Origin: base, "X-Memorias-Token": "invalid" },
        data: project,
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post("/api/pdf", {
        headers: { Origin: base, "X-Memorias-Token": token },
        data: { ...project, html: "<script>evil()</script>" },
      })
    ).status(),
  ).toBe(400);
});

test("Navegación por teclado: crear, escribir y volver al panel", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Título del documento" }),
  ).toBeFocused();
  await page.keyboard.insertText("Documento con teclado");
  await page.keyboard.press("Tab");
  await page.keyboard.insertText("Autor de prueba");
  const submit = page.getByRole("button", {
    name: "Crear y empezar a escribir",
  });
  for (
    let i = 0;
    i < 20 && !(await submit.evaluate((el) => el === document.activeElement));
    i++
  )
    await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toBeVisible();
  await page.getByRole("textbox", { name: "Contenido del documento" }).focus();
  await page.keyboard.insertText("Texto escrito con teclado.");
  await page.keyboard.press("ControlOrMeta+s");
  await saved(page);
  await page
    .getByRole("button", { name: "Mis documentos", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: "Abrir Documento con teclado",
      exact: true,
    }),
  ).toBeVisible();
});

test("Un navegador que bloquea IndexedDB muestra un error y no simula un guardado", async ({
  page,
}) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException("Storage denied", "SecurityError");
    };
  });
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "No se ha podido abrir el archivo local",
  );
  await page
    .getByRole("button", { name: "Crear documento", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Título del documento" })
    .fill("No debe simular guardado");
  await page
    .getByRole("button", { name: "Crear y empezar a escribir" })
    .click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toHaveCount(0);
});

test("Un fallo de exportación deja intacto el texto y permite guardar una copia", async ({
  page,
}) => {
  await create(page, "PDF con error recuperable");
  await page
    .getByRole("textbox", { name: "Contenido del documento" })
    .fill("Este contenido no puede perderse por un fallo de PDF.");
  await saved(page);
  await page.route("**/api/pdf", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({
        error: "No se ha podido generar el PDF de prueba.",
      }),
    }),
  );
  await page.getByRole("button", { name: "Exportar PDF", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "No se ha podido generar el PDF",
  );
  await expect(
    page.getByRole("textbox", { name: "Contenido del documento" }),
  ).toContainText("no puede perderse");
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Guardar copia", exact: true })
    .click();
  expect((await download).suggestedFilename()).toMatch(/\.memorias$/);
});

test("El PDF rechaza una portada desbordada en lugar de entregar texto recortado", async ({
  request,
}) => {
  const project = createProject("Prueba ".repeat(25).trim());
  project.cover = {
    ...project.cover,
    institution: "Institución ".repeat(15).trim(),
    school: "Facultad ".repeat(19).trim(),
    // Ni estrechando huecos y logotipo caben sesenta autores.
    author: Array.from({ length: 60 }, (_, i) => `Autor ${i + 1}`).join("\n"),
    tutor: "Tutor ".repeat(29).trim(),
    subtitle: "Subtítulo ".repeat(23).trim(),
    date: "Fecha ".repeat(13).trim(),
    degree: "Titulación ".repeat(15).trim(),
    subject: "Asignatura ".repeat(16).trim(),
    studentId: "DEMOSTRACION ".repeat(6).trim(),
    group: "DEMOSTRACION ".repeat(6).trim(),
    academicYear: "DEMOSTRACION ".repeat(6).trim(),
  };
  const { token } = (await (await request.get("/api/session")).json()) as {
    token: string;
  };
  const response = await request.post("/api/pdf", {
    headers: { Origin: base, "X-Memorias-Token": token },
    data: project,
  });
  expect(response.status()).toBe(500);
  expect(await response.json()).toMatchObject({
    error: expect.stringContaining("portada que no cabe"),
  });
});
test("Una portada con muchos autores se ajusta para caber en vez de rechazarse", async ({
  request,
}) => {
  const project = createProject("Memoria con un grupo de trabajo numeroso");
  project.cover = {
    ...project.cover,
    institution: "Institución de demostración",
    school: "Facultad de demostración",
    degree: "Titulación de demostración",
    subject: "Asignatura de demostración",
    subtitle: "Subtítulo de demostración",
    tutor: "Tutoría de demostración",
    date: "Fecha de demostración",
    author: Array.from({ length: 20 }, (_, i) => `Persona ${i + 1}`).join("\n"),
  };
  const { token } = (await (await request.get("/api/session")).json()) as {
    token: string;
  };
  const response = await request.post("/api/pdf", {
    headers: { Origin: base, "X-Memorias-Token": token },
    data: project,
  });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/pdf");
});
test("Un salto de línea dentro de texto en negrita se guarda sin avisos", async ({
  page,
}) => {
  await create(page, "Saltos con formato");
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("Primera línea");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("Segunda línea");
  await saved(page);
  await expect(page.getByText("no se ha guardado")).toHaveCount(0);
  await page.reload();
  await expect(editor).toContainText("Segunda línea");
});
test("El historial permite volver a una versión anterior sin perder la actual", async ({
  page,
}) => {
  await create(page, "Historial ficticio");
  const editor = page.getByRole("textbox", { name: "Contenido del documento" });
  await editor.click();
  await page.keyboard.type("Texto que se borrará sin querer");
  await saved(page);
  await page.getByRole("button", { name: "Historial de versiones" }).click();
  const list = page.getByRole("list", { name: "Versiones guardadas" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await list.getByRole("button", { name: /^Restaurar la versión/ }).click();
  await expect(editor).not.toContainText("Texto que se borrará");
  await saved(page);
  await page.getByRole("button", { name: "Historial de versiones" }).click();
  await expect(list.getByText("antes de restaurar")).toBeVisible();
  await page.screenshot({ path: "tmp/revision/historial.png" });
  await list
    .getByRole("listitem")
    .filter({ hasText: "antes de restaurar" })
    .getByRole("button")
    .click();
  await expect(editor).toContainText("Texto que se borrará sin querer");
  await page.reload();
  await expect(editor).toContainText("Texto que se borrará sin querer");
});
