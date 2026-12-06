import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { Dexie } from "dexie";
import { UNIVERSITIES } from "../src/institutions/catalog.js";
import { TEMPLATES, COVERS } from "../src/templates/catalog.js";
import {
  withTemplate,
  withCover,
  withInstitution,
} from "../src/templates/selection.js";
import { validateProject } from "../src/domain/project.js";
import { isLocalLogo } from "../src/domain/logo.js";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import {
  LocalRepository,
  ProjectDatabase,
} from "../src/persistence/repository.js";
import { asAcademicDocument } from "../src/pdf/project-document.js";
import { phase2Fixture } from "./phase2-fixture.js";
function legacy() {
  const p = phase2Fixture();
  return {
    schemaVersion: 2,
    id: p.id,
    revision: 4,
    title: p.title,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    deletedAt: null,
    content: p.content,
    cover: {
      institution: p.cover.institution,
      school: p.cover.school,
      author: p.cover.author,
      tutor: p.cover.tutor,
      subtitle: p.cover.subtitle,
      date: p.cover.date,
    },
  };
}
test("Las 54 combinaciones de universidad, plantilla y portada conservan contenido y elecciones independientes", () => {
  const original = phase2Fixture();
  const text = JSON.stringify(original.content);
  for (const u of UNIVERSITIES)
    for (const t of TEMPLATES)
      for (const c of COVERS) {
        const next = withCover(
          withTemplate(withInstitution(original, u.id), t.id),
          c.id,
        );
        assert.equal(next.content, original.content);
        assert.equal(JSON.stringify(next.content), text);
        assert.equal(next.cover.institution, u.name);
        assert.equal(next.cover.author, original.cover.author);
        assert.equal(next.presentation.templateId, t.id);
        assert.equal(next.presentation.coverId, c.id);
        const decoded = validateProject(next);
        assert.deepEqual(decoded.content, original.content);
        const imported = importBackup(exportBackup(next));
        assert.deepEqual(imported.presentation, next.presentation);
        assert.deepEqual(imported.cover, next.cover);
        assert.equal(imported.institutionId, u.id);
        assert.equal(asAcademicDocument(next).presentation.templateId, t.id);
      }
});
test("La migración de fase 1 conserva fechas, revisiones, portada y contenido; las copias antiguas siguen importándose", () => {
  const old = legacy();
  const migrated = validateProject(old);
  assert.equal(migrated.schemaVersion, 6);
  assert.equal(migrated.revision, old.revision);
  assert.equal(migrated.createdAt, old.createdAt);
  assert.equal(migrated.updatedAt, old.updatedAt);
  assert.deepEqual(migrated.content, old.content);
  for (const [key, value] of Object.entries(old.cover))
    assert.equal(migrated.cover[key as keyof typeof old.cover], value);
  assert.equal(migrated.presentation.templateId, "academica-clasica");
  assert.equal(migrated.cover.logo, null);
  const imported = importBackup(
    JSON.stringify({
      format: "memorias-project",
      formatVersion: 1,
      project: old,
    }),
  );
  assert.deepEqual(imported.content, old.content);
  assert.notEqual(imported.id, old.id);
});
test("IndexedDB se actualiza sin reescribir registros y conserva el original en la primera modificación", async () => {
  const name = `migration-${crypto.randomUUID()}`;
  const old = legacy();
  const previous = new Dexie(name);
  previous.version(1).stores({ documents: "id, updatedAt, title, deletedAt" });
  await previous.table("documents").add(old);
  previous.close();
  const repo = new LocalRepository(new ProjectDatabase(name));
  try {
    const loaded = await repo.get(old.id);
    assert.equal(
      (
        (await repo.db.table("documents").get(old.id)) as {
          schemaVersion: number;
        }
      ).schemaVersion,
      2,
    );
    const next = await repo.save(
      withTemplate(loaded, "academica-moderna"),
      old.revision,
    );
    assert.equal(next.revision, 5);
    assert.deepEqual((await repo.db.legacyBackups.get(old.id))?.original, old);
    await repo.save(withCover(next, "moderna"), 5);
    assert.deepEqual((await repo.db.legacyBackups.get(old.id))?.original, old);
  } finally {
    await repo.db.delete();
  }
});
test("Los IDs desconocidos y los logos externos o manipulados se rechazan antes de guardar", () => {
  const p = phase2Fixture();
  assert.throws(() =>
    validateProject({ ...p, institutionId: "universidad-inventada" }),
  );
  assert.throws(() =>
    validateProject({
      ...p,
      presentation: { ...p.presentation, templateId: "<style>" },
    }),
  );
  assert.throws(() =>
    validateProject({
      ...p,
      presentation: { ...p.presentation, coverId: "otra" },
    }),
  );
  for (const dataUrl of [
    "https://example.org/logo.png",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,QUFBQQ==",
  ]) {
    assert.equal(isLocalLogo({ name: "logo", dataUrl }), false);
    assert.throws(() =>
      validateProject({
        ...p,
        cover: { ...p.cover, logo: { name: "logo", dataUrl } },
      }),
    );
  }
});
