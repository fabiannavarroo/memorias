import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { Dexie } from "dexie";
import { createProject, validateProject } from "../src/domain/project.js";
import {
  presetStyle,
  resolveStyle,
  validateStyle,
  styleVariables,
} from "../src/templates/style.js";
import { withTemplate } from "../src/templates/selection.js";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import {
  LocalRepository,
  ProjectDatabase,
} from "../src/persistence/repository.js";
import { StyleRepository } from "../src/persistence/styles.js";
import { renderDocument } from "../src/pdf/render.js";
import { asAcademicDocument } from "../src/pdf/project-document.js";

test("Los ajustes se conservan al cambiar plantilla, guardar e importar sin alterar contenido", () => {
  const p = createProject("Prueba ficticia");
  p.presentation.style = {
    ...presetStyle("academica-moderna"),
    titleColor: "#74283e",
    orientation: "landscape",
    numberStart: 7,
  };
  const before = JSON.stringify(p.content);
  const next = withTemplate(p, "tecnica-minimalista");
  assert.equal(next.content, p.content);
  assert.equal(resolveStyle(next.presentation).titleColor, "#74283e");
  const restored = importBackup(exportBackup(next));
  assert.equal(JSON.stringify(restored.content), before);
  assert.deepEqual(restored.presentation, next.presentation);
  assert.equal(
    styleVariables(next.presentation)["--doc-body-font"],
    '"Libertinus Serif"',
  );
});
test("Solo se aceptan estilos con medidas acotadas, fuentes locales y colores seguros", () => {
  for (const style of [
    { textColor: "red" },
    { textColor: "#000000; color:red" },
    { bodyFont: "url(https://example.org)" },
    { numberStart: 1.5 },
    { marginLeftMm: 9 },
    { lineHeight: Infinity },
    { bodySizePt: NaN },
    { headerEnabled: "false" },
    { orientation: "square" },
    { unknown: 2 },
    { headerLeft: "x".repeat(61) },
    { headerRight: "a\nb" },
  ]) {
    assert.throws(() => validateStyle(style));
    const p = createProject("Estilo inválido");
    assert.throws(() =>
      validateProject({ ...p, presentation: { ...p.presentation, style } }),
    );
  }
  assert.deepEqual(
    validateStyle({
      footerLeft: '"</style><script>prueba</script>',
      numberStart: 999,
    }),
    { footerLeft: '"</style><script>prueba</script>', numberStart: 999 },
  );
});
test("Los proyectos y copias de fase 2 migran conservando metadatos y presentación", () => {
  const p = createProject("Copia de fase 2");
  const old = {
    ...Object.fromEntries(
      Object.entries(p).filter(([key]) => key !== "scholarly"),
    ),
    schemaVersion: 3,
  };
  const decoded = validateProject(old);
  assert.equal(decoded.schemaVersion, 6);
  assert.deepEqual(decoded.presentation, p.presentation);
  assert.deepEqual(decoded.content, p.content);
  const imported = importBackup(
    JSON.stringify({
      format: "memorias-project",
      formatVersion: 2,
      project: old,
    }),
  );
  assert.deepEqual(imported.content, p.content);
  assert.notEqual(imported.id, p.id);
});
test("La base anterior no se reescribe al leer y conserva esquema 3 en la primera edición", async () => {
  const name = `phase3-${crypto.randomUUID()}`,
    p = createProject("Anterior"),
    old = {
      ...Object.fromEntries(
        Object.entries(p).filter(([key]) => key !== "scholarly"),
      ),
      schemaVersion: 3,
    };
  const legacy = new Dexie(name);
  legacy.version(2).stores({
    documents: "id, updatedAt, title, deletedAt",
    legacyBackups: "id",
  });
  await legacy.table("documents").add(old);
  legacy.close();
  const repo = new LocalRepository(new ProjectDatabase(name));
  try {
    const loaded = await repo.get(p.id);
    assert.equal(Number((await repo.db.documents.get(p.id))?.schemaVersion), 3);
    loaded.presentation.style = { bodySizePt: 14 };
    await repo.save(loaded, 0);
    assert.deepEqual(
      (await repo.db.legacyBackups.get(`${p.id}:3`))?.original,
      old,
    );
    assert.equal((await repo.get(p.id)).presentation.style?.bodySizePt, 14);
  } finally {
    await repo.db.delete();
  }
});
test("La biblioteca local guarda, duplica, renombra, aplica y elimina estilos independientes", async () => {
  const db = new ProjectDatabase(`styles-${crypto.randomUUID()}`),
    styles = new StyleRepository(db),
    p = createProject("Prueba");
  try {
    p.presentation.style = {
      titleColor: "#74283e",
      bodyFont: "Source Sans 3",
      marginTopMm: 30,
    };
    const saved = await styles.create("Mi estilo", p.presentation);
    const copy = await styles.duplicate(saved.id);
    await styles.rename(copy.id, "Informe propio");
    assert.equal((await styles.list()).length, 2);
    const applied = {
      ...p,
      presentation: {
        ...p.presentation,
        templateId: copy.templateId,
        style: copy.style,
      },
    };
    assert.equal(applied.content, p.content);
    assert.equal(resolveStyle(applied.presentation).marginTopMm, 30);
    await styles.remove(saved.id);
    assert.equal(resolveStyle(applied.presentation).titleColor, "#74283e");
    assert.equal((await styles.list())[0]?.name, "Informe propio");
    await assert.rejects(() => styles.create(" ", p.presentation));
  } finally {
    await db.delete();
  }
});
test("El PDF escapa cabeceras y aplica configuración de página, número y tokens", () => {
  const p = createProject("Estilo ficticio");
  p.presentation.style = {
    headerLeft: '"</style><script>demo</script>',
    orientation: "landscape",
    numberPosition: "center",
    numberStart: 7,
    bodyFont: "Source Sans 3",
  };
  const html = renderDocument(asAcademicDocument(p), "", "", "");
  assert.ok(!html.includes("</style><script>"));
  assert.ok(html.includes("size:A4 landscape"));
  assert.ok(html.includes('@bottom-center {content:"pág. " counter(page)'));
  assert.ok(html.includes("counter-reset:none; counter-increment:page 6"));
  assert.ok(html.includes('--doc-body-font:"Source Sans 3"'));
});

test("La portada sigue el color de los títulos salvo que se elija uno propio", () => {
  const p = createProject("Prueba de color de portada");
  p.presentation.style = { titleColor: "#74283e" };
  assert.equal(resolveStyle(p.presentation).coverColor, "#74283e");
  p.presentation.style = { titleColor: "#74283e", coverColor: "#286155" };
  assert.equal(resolveStyle(p.presentation).coverColor, "#286155");
  assert.equal(styleVariables(p.presentation)["--doc-cover"], "#286155");
});
