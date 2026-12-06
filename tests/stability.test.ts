import { renderRichText } from "../src/pdf/rich-text.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import { DocumentSession } from "../src/persistence/session.js";
import {
  createProject,
  type Project,
  validateProject,
} from "../src/domain/project.js";
import type { ProjectRepository } from "../src/persistence/repository.js";
function memory(initial: Project) {
  let current = structuredClone(initial);
  const writes: string[] = [];
  const repo: ProjectRepository = {
    list: async () => [current],
    get: async () => current,
    create: async (p) => p,
    save: async (p, revision) => {
      writes.push(p.title);
      current = { ...p, revision: revision + 1 };
      return current;
    },
  };
  return { repo, writes, get: () => current };
}
test("Un cambio recibido al anunciar Guardado no queda pendiente sin escribir", async () => {
  const p = createProject("Inicial"),
    storage = memory(p),
    session = new DocumentSession(p, storage.repo);
  let second = false;
  session.subscribe(() => {
    if (session.state.status === "saved" && !second) {
      second = true;
      session.update({ ...session.current, title: "Último cambio" });
    }
  });
  session.update({ ...p, title: "Primer cambio" });
  await session.flush();
  assert.equal(storage.get().title, "Último cambio");
  assert.equal(session.current.revision, 2);
  assert.equal(session.state.status, "saved");
});
test("Los errores de guardado conservan el último borrador y un reintento lo confirma", async () => {
  const p = createProject("Inicial"),
    storage = memory(p);
  let fail = true;
  const original = storage.repo.save;
  storage.repo.save = async (...args) => {
    if (fail) throw new DOMException("Cuota simulada", "QuotaExceededError");
    return original(...args);
  };
  const session = new DocumentSession(p, storage.repo);
  session.update({ ...p, title: "A" });
  await assert.rejects(session.flush());
  session.update({ ...session.current, title: "B" });
  session.update({ ...session.current, title: "C" });
  fail = false;
  await session.retry();
  assert.equal(storage.get().title, "C");
  assert.equal(session.current.title, "C");
  assert.equal(session.state.status, "saved");
});
test("Un documento antiguo válido cerca del límite se puede migrar y recuperar", () => {
  const p = createProject("Migración cerca del límite");
  const table = (id: string) => ({
    type: "academicBlock" as const,
    attrs: {
      id,
      data: {
        kind: "table" as const,
        title: "Ensayo ficticio",
        caption: "",
        header: true,
        widths: [100],
        aligns: ["left" as const],
        cells: Array.from({ length: 201 }, () => ["x".repeat(2000)]),
      },
    },
  });
  p.content = {
    type: "doc",
    content: Array.from({ length: 11 }, (_, i) => table(`big-${i}`)),
  };
  const { scholarly: _, ...legacy } = p;
  const old = { ...legacy, schemaVersion: 5 };
  const oldLimit = 4 * 1024 * 1024 - 128;
  let bytes = Buffer.byteLength(JSON.stringify(old));
  // Remove characters, not rows or structures, until the old project is exactly valid under its old budget.
  let remove = bytes - oldLimit;
  for (const node of old.content.content ?? []) {
    const d = node.attrs?.data;
    if (d?.kind === "table")
      for (const row of d.cells) {
        const n = Math.min(remove, row[0]!.length);
        row[0] = row[0]!.slice(0, row[0]!.length - n);
        remove -= n;
        if (remove === 0) break;
      }
    if (remove === 0) break;
  }
  bytes = Buffer.byteLength(JSON.stringify(old));
  assert.equal(bytes, oldLimit);
  const migrated = validateProject(old);
  assert.deepEqual(migrated.content, old.content);
  assert.deepEqual(importBackup(exportBackup(migrated)).content, old.content);
});

test("Una copia en el límite actual se recupera y un exceso se rechaza antes de guardar", () => {
  const p = createProject("Capacidad máxima ficticia");
  p.content = {
    type: "doc",
    content: Array.from({ length: 21 }, (_, i) => ({
      type: "academicBlock",
      attrs: {
        id: `capacity-${i}`,
        data: {
          kind: "table",
          title: "Ensayo ficticio",
          caption: "",
          header: true,
          widths: [100],
          aligns: ["left"],
          cells: Array.from({ length: 201 }, () => ["x".repeat(2000)]),
        },
      },
    })),
  };
  let remove = Buffer.byteLength(JSON.stringify(p)) - (8 * 1024 * 1024 - 128);
  for (const n of p.content.content!) {
    const d = n.attrs!.data!;
    if (d.kind === "table")
      for (const row of d.cells) {
        const count = Math.min(remove, row[0]!.length);
        row[0] = row[0]!.slice(0, row[0]!.length - count);
        remove -= count;
        if (!remove) break;
      }
    if (!remove) break;
  }
  assert.equal(Buffer.byteLength(JSON.stringify(p)), 8 * 1024 * 1024 - 128);
  assert.deepEqual(importBackup(exportBackup(p)).content, p.content);
  const d = p.content.content!.at(-1)!.attrs!.data!;
  if (d.kind === "table") d.caption += "x";
  assert.throws(() => validateProject(p), /8 MB/);
  assert.throws(() => importBackup(" ".repeat(8 * 1024 * 1024 + 1)), /8 MB/);
});

test("Los enlaces con título nulo de Tiptap se guardan y recuperan sin rechazar el documento", () => {
  const p = createProject("Enlaces de ensayo");
  p.content = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        attrs: { id: "link-paragraph" },
        content: [
          {
            type: "text",
            text: "Enlace ficticio",
            marks: [
              {
                type: "link",
                attrs: { href: "https://example.org", title: null },
              },
            ],
          },
        ],
      },
      { type: "pageBreak", attrs: { id: "break-after-link" } },
      { type: "paragraph", attrs: { id: "after-break" } },
    ],
  };
  const valid = validateProject(p);
  assert.deepEqual(importBackup(exportBackup(valid)).content, valid.content);
  assert.equal(
    valid.content.content![0]!.content![0]!.marks![0]!.attrs!.title,
    null,
  );
  const attrs = p.content.content![0]!.content![0]!.marks![0]!.attrs!;
  attrs.title = '" onmouseover="alert(1)';
  const titled = validateProject(p);
  assert.deepEqual(importBackup(exportBackup(titled)).content, titled.content);
  assert.match(
    renderRichText(titled.content),
    /title="&quot; onmouseover=&quot;alert\(1\)"/,
  );
  attrs.title = "x".repeat(2049);
  assert.throws(() => validateProject(p));
});
