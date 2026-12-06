import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  referenceContext,
  referenceText,
  validateScholarly,
  validateEntry,
} from "../src/scholarly/model.js";
import { renderBibliography, renderToc } from "../src/scholarly/render.js";
import { validateProject, validateContent } from "../src/domain/project.js";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import {
  LocalRepository,
  ProjectDatabase,
} from "../src/persistence/repository.js";
import { scholarlyFixture } from "./scholarly-fixture.js";
import { validateAcademic } from "../src/academic/data.js";
import { renderRichText } from "../src/pdf/rich-text.js";
test("Los números de citas, figuras y tablas se recalculan por ID sin modificar el contenido", () => {
  const p = scholarlyFixture(),
    before = JSON.stringify(p.content),
    ctx = referenceContext(p.content, p.scholarly);
  assert.equal(ctx.byId.get("imagen")?.label, "Figura 1");
  assert.equal(ctx.byId.get("second-table")?.label, "Tabla 2");
  assert.equal(ctx.byId.get("detalle")?.prefix, "2.1");
  assert.equal(ctx.citations.get("ref-a"), 1);
  p.scholarly.references.reverse();
  const reversed = referenceContext(p.content, p.scholarly);
  assert.equal(reversed.citations.get("ref-a"), 2);
  assert.equal(JSON.stringify(p.content), before);
  const nodes = p.content.content!,
    i = nodes.findIndex((n) => n.attrs?.id === "second-image"),
    image = nodes.splice(i, 1)[0]!;
  nodes.splice(
    nodes.findIndex((n) => n.attrs?.id === "imagen"),
    0,
    image,
  );
  const moved = referenceContext(p.content, p.scholarly);
  assert.equal(moved.byId.get("imagen")?.label, "Figura 2");
  assert.equal(moved.byId.get("tabla")?.label, "Tabla 1");
});
test("Un elemento sin número no muestra «Figura N.» ni consume número", () => {
  const p = scholarlyFixture(),
    nodes = p.content.content!,
    first = nodes.find((n) => n.attrs?.id === "imagen")!,
    before = referenceContext(p.content, p.scholarly).byId.get("second-image")!
      .label;
  first.attrs!.data = validateAcademic({ ...first.attrs!.data, unnumbered: true });
  const ctx = referenceContext(p.content, p.scholarly);
  assert.equal(ctx.byId.get("imagen")?.prefix, "");
  assert.match(ctx.byId.get("imagen")?.label ?? "", /^figura «/);
  assert.equal(
    ctx.byId.get("second-image")?.label,
    `Figura ${Number(before.split(" ")[1]) - 1}`,
  );
  assert.equal(ctx.byId.get("tabla")?.label, "Tabla 1");
  assert.deepEqual(validateContent(p.content), p.content);
});
test("La bibliografía, citas y referencias internas sobreviven a guardado y copia", async () => {
  const p = scholarlyFixture(),
    repo = new LocalRepository(
      new ProjectDatabase(`scholarly-${crypto.randomUUID()}`),
    );
  try {
    await repo.create(p);
    const loaded = await repo.get(p.id);
    assert.deepEqual(loaded.scholarly, p.scholarly);
    const copy = importBackup(exportBackup(loaded));
    assert.deepEqual(copy.content, p.content);
    assert.deepEqual(copy.scholarly, p.scholarly);
    assert.notEqual(copy.id, p.id);
  } finally {
    await repo.db.delete();
  }
});
test("Los destinos ausentes quedan identificados, sin reutilizar números obsoletos", () => {
  const p = scholarlyFixture();
  p.content.content = p.content.content!.filter(
    (n) => n.attrs?.id !== "imagen",
  );
  p.scholarly.references = p.scholarly.references.slice(1);
  const ctx = referenceContext(p.content, p.scholarly);
  assert.equal(ctx.problems.length, 2);
  assert.equal(
    referenceText(
      { type: "crossReference", attrs: { targetId: "imagen" } },
      ctx,
    ),
    "[Destino eliminado]",
  );
  assert.equal(
    referenceText({ type: "citation", attrs: { referenceId: "ref-a" } }, ctx),
    "[Cita sin referencia]",
  );
});
test("La entrada manual se valida y escapa sin afirmar estilos externos ni ejecutar enlaces", () => {
  const p = scholarlyFixture(),
    r = p.scholarly.references[0]!;
  assert.throws(() => validateEntry({ ...r, url: "javascript:alert(1)" }));
  assert.throws(() =>
    validateEntry({ ...r, doi: "https://doi.org/10.1/ejemplo" }),
  );
  assert.throws(() =>
    validateScholarly({ ...p.scholarly, references: [r, r] }),
  );
  assert.throws(() => validateScholarly({ ...p.scholarly, pageLimit: 0 }));
  assert.throws(() =>
    validateContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "crossReference", attrs: { targetId: '" onclick="bad' } },
          ],
        },
      ],
    }),
  );
  r.title = "<script>texto de ensayo</script>";
  const ctx = referenceContext(p.content, p.scholarly),
    html = renderBibliography(ctx);
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(renderToc(ctx).includes('data-anchor="mem-block-resultados"'));
  assert.ok(renderRichText(p.content, ctx).includes('href="#mem-bib-ref-a"'));
});
test("La fase 4 migra conservando su formato y su registro original antes de editar", async () => {
  const p = scholarlyFixture(),
    { scholarly: _, ...previous } = p,
    old = { ...previous, schemaVersion: 5 };
  const repo = new LocalRepository(
    new ProjectDatabase(`phase5-${crypto.randomUUID()}`),
  );
  try {
    await repo.db.table("documents").add(old);
    const loaded = await repo.get(p.id);
    assert.equal(loaded.schemaVersion, 6);
    assert.deepEqual(loaded.content, p.content);
    assert.equal(loaded.scholarly.numberObjects, false);
    assert.equal(Number((await repo.db.documents.get(p.id))?.schemaVersion), 5);
    await repo.save(
      { ...loaded, scholarly: { ...loaded.scholarly, toc: true } },
      0,
    );
    assert.deepEqual(
      (await repo.db.legacyBackups.get(`${p.id}:5`))?.original,
      old,
    );
    const imported = importBackup(
      JSON.stringify({
        format: "memorias-project",
        formatVersion: 4,
        project: old,
      }),
    );
    assert.deepEqual(imported.content, old.content);
    assert.equal(validateProject(imported).schemaVersion, 6);
  } finally {
    await repo.db.delete();
  }
});
