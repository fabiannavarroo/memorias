import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  createProject,
  validateProject,
  validateContent,
  safeLink,
  type Project,
} from "../src/domain/project.js";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import {
  LocalRepository,
  ProjectDatabase,
  ConflictError,
  type ProjectRepository,
} from "../src/persistence/repository.js";
import { DocumentSession } from "../src/persistence/session.js";
import { renderRichText } from "../src/pdf/rich-text.js";
const repo = () =>
  new LocalRepository(new ProjectDatabase(`test-${crypto.randomUUID()}`));
test("IndexedDB: crear, abrir de nuevo, renombrar, papelera y recuperar sin perder texto", async () => {
  const repository = repo();
  try {
    const doc = createProject(
      "Memoria de prueba",
      "Alex Ejemplo",
      "Institución ficticia",
    );
    doc.content = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          attrs: { id: "p1" },
          content: [
            {
              type: "text",
              text: "Texto con ñ y acentos.",
              marks: [{ type: "bold" }],
            },
          ],
        },
      ],
    };
    await repository.create(doc);
    repository.db.close();
    await repository.db.open();
    assert.deepEqual((await repository.get(doc.id)).content, doc.content);
    const renamed = await repository.save({ ...doc, title: "Nuevo título" }, 0);
    const trashed = await repository.save(
      { ...renamed, deletedAt: new Date().toISOString() },
      1,
    );
    assert.ok((await repository.list())[0]?.deletedAt);
    const restored = await repository.save({ ...trashed, deletedAt: null }, 2);
    assert.equal(restored.revision, 3);
    assert.deepEqual(restored.content, doc.content);
  } finally {
    await repository.db.delete();
  }
});
test("Las revisiones impiden que una pestaña antigua sobrescriba otro guardado", async () => {
  const repository = repo();
  try {
    const doc = await repository.create(createProject("Compartido"));
    await repository.save({ ...doc, title: "Primera pestaña" }, 0);
    await assert.rejects(
      repository.save({ ...doc, title: "Pestaña antigua" }, 0),
      ConflictError,
    );
    assert.equal((await repository.get(doc.id)).title, "Primera pestaña");
  } finally {
    await repository.db.delete();
  }
});
test("La cola conserva el último cambio aunque el guardado anterior tarde", async () => {
  const doc = createProject("Inicial");
  const writes: Project[] = [];
  let release: (() => void) | undefined;
  let started: (() => void) | undefined;
  const firstWrite = new Promise<void>((resolve) => {
    started = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const repository: ProjectRepository = {
    list: async () => [],
    get: async () => doc,
    create: async (p) => p,
    save: async (p, revision) => {
      if (writes.length === 0) {
        writes.push(p);
        started!();
        await gate;
      } else writes.push(p);
      return { ...p, revision: revision + 1 };
    },
  };
  const session = new DocumentSession(doc, repository);
  let notifications = 0;
  session.subscribe(() => {
    notifications++;
  });
  session.update({ ...doc, title: "Primer cambio" });
  await firstWrite;
  session.update({ ...doc, title: "Último cambio" });
  release!();
  await session.flush();
  assert.equal(writes.at(-1)?.title, "Último cambio");
  assert.equal(session.current.title, "Último cambio");
  assert.equal(session.current.revision, 2);
  assert.equal(session.state.status, "saved");
  assert.ok(notifications >= 3);
});
test("Un error de cuota conserva la edición en memoria y permite reintentar", async () => {
  const doc = createProject("Inicial");
  let fail = true;
  const repository: ProjectRepository = {
    list: async () => [],
    get: async () => doc,
    create: async (p) => p,
    save: async (p, r) => {
      if (fail) throw new DOMException("Sin espacio", "QuotaExceededError");
      return { ...p, revision: r + 1 };
    },
  };
  const session = new DocumentSession(doc, repository);
  session.update({ ...doc, title: "Texto pendiente" });
  await assert.rejects(session.flush());
  assert.equal(session.current.title, "Texto pendiente");
  assert.equal(session.state.status, "error");
  session.update({ ...session.current, title: "Último texto pendiente" });
  fail = false;
  await session.retry();
  assert.equal(session.state.status, "saved");
  assert.equal(session.current.title, "Último texto pendiente");
});
test("La copia editable conserva texto y formato, se importa con otro ID y rechaza formatos incompatibles", () => {
  const doc = createProject("Copia");
  doc.content = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { id: "h1", level: 1, textAlign: "center" },
        content: [{ type: "text", text: "Título" }],
      },
      {
        type: "orderedList",
        attrs: { id: "ol", start: 1, type: null },
        content: [
          {
            type: "listItem",
            attrs: { id: "li" },
            content: [
              {
                type: "paragraph",
                attrs: { id: "p2" },
                content: [{ type: "text", text: "Elemento" }],
              },
            ],
          },
        ],
      },
    ],
  };
  const imported = importBackup(exportBackup(doc));
  assert.notEqual(imported.id, doc.id);
  assert.deepEqual(imported.content, doc.content);
  assert.deepEqual(imported.cover, doc.cover);
  assert.throws(() => importBackup("{"));
  assert.throws(() =>
    importBackup(
      JSON.stringify({
        format: "memorias-project",
        formatVersion: 999,
        project: doc,
      }),
    ),
  );
  assert.throws(() => importBackup(" ".repeat(8 * 1024 * 1024 + 1)));
});
test("El esquema rechaza HTML arbitrario, recursos externos, IDs duplicados y enlaces peligrosos", () => {
  for (const href of [
    "javascript:alert(1)",
    "data:text/html,test",
    "file:///tmp/a",
    "https://a.com\n",
  ])
    assert.equal(safeLink(href), false);
  assert.equal(safeLink("https://example.org/a?q=1"), true);
  const doc = createProject("Seguro");
  assert.throws(() =>
    validateProject({ ...doc, html: "<script>alert(1)</script>" }),
  );
  assert.throws(() =>
    validateContent({
      type: "doc",
      content: [{ type: "image", attrs: { src: "https://example.org" } }],
    }),
  );
  assert.throws(() =>
    validateContent({
      type: "doc",
      content: [
        { type: "paragraph", attrs: { id: "same" } },
        { type: "paragraph", attrs: { id: "same" } },
      ],
    }),
  );
  assert.throws(() =>
    validateContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Enlace",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
      ],
    }),
  );
});
test("El PDF representa las marcas permitidas y escapa contenido malicioso", () => {
  const node = validateContent({
    type: "doc",
    content: [
      {
        type: "paragraph",
        attrs: { textAlign: "right" },
        content: [
          {
            type: "text",
            text: "<script>&",
            marks: [{ type: "bold" }, { type: "underline" }],
          },
        ],
      },
    ],
  });
  const html = renderRichText(node);
  assert.ok(html.includes("<u><strong>&lt;script&gt;&amp;</strong></u>"));
  assert.ok(html.includes("text-align:right"));
  assert.ok(!html.includes("<script>"));
});
test("Color, resaltado y tamaño se normalizan y los valores ajenos se descartan", () => {
  const content = (attrs: Record<string, unknown>) =>
    validateContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Texto", marks: [{ type: "textStyle", attrs }] },
          ],
        },
      ],
    });
  const marks = (attrs: Record<string, unknown>) =>
    content(attrs).content![0]!.content![0]!.marks;
  assert.deepEqual(
    marks({ color: "rgb(198, 40, 40)", backgroundColor: "#FF0", fontSize: "16px" }),
    [
      {
        type: "textStyle",
        attrs: { color: "#c62828", backgroundColor: "#ffff00", fontSize: "12pt" },
      },
    ],
  );
  // Valores no admitidos: se quita el estilo entero si no queda nada.
  assert.equal(
    marks({ color: "url(javascript:x)", backgroundColor: "transparent", fontSize: "300pt" }),
    undefined,
  );
  assert.throws(() => content({ fontFamily: "Comic Sans" }));
});
test("Un salto de línea dentro de texto con formato se guarda y los fallos dicen su causa", () => {
  const doc = (content: unknown[]) => ({
    type: "doc",
    content: [{ type: "paragraph", content }],
  });
  const saved = validateContent(
    doc([
      { type: "text", text: "a", marks: [{ type: "bold" }] },
      { type: "hardBreak", marks: [{ type: "bold" }] },
      { type: "text", text: "b", marks: [{ type: "bold" }] },
    ]),
  );
  assert.equal(saved.content![0]!.content![1]!.marks, undefined);
  assert.throws(
    () =>
      validateContent({
        type: "doc",
        content: [
          {
            type: "academicBlock",
            attrs: { data: { kind: "formula", latex: "\\color{red}x", display: true } },
          },
        ],
      }),
    /Una fórmula no es válida/,
  );
  assert.throws(
    () =>
      validateContent(
        doc([
          {
            type: "text",
            text: "x",
            marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
          },
        ]),
      ),
    /enlace/,
  );
});
test("El historial guarda copias periódicas del estado anterior y poda las antiguas", async () => {
  const { LocalRepository, ProjectDatabase } = await import(
    "../src/persistence/repository.js"
  );
  const { versionsToPrune, shouldSnapshot } = await import(
    "../src/persistence/versions.js"
  );
  const repo = new LocalRepository(new ProjectDatabase(`historial-${Math.random()}`));
  const p = await repo.create(createProject("Historial ficticio"));
  const edited = await repo.save({ ...p, title: "Título cambiado" }, p.revision);
  await new Promise((r) => setTimeout(r, 20));
  let versions = await repo.versions(p.id);
  assert.equal(versions.length, 1);
  assert.equal(versions[0]!.project.title, "Historial ficticio");
  // Dentro del intervalo no se hacen más copias automáticas.
  await repo.save({ ...edited, title: "Otro título" }, edited.revision);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((await repo.versions(p.id)).length, 1);
  assert.equal(await repo.snapshot(edited, "restore"), true);
  versions = await repo.versions(p.id);
  assert.equal(versions.length, 2);
  assert.equal((await repo.version(versions[0]!.key!)).project.title, "Título cambiado");
  assert.equal(shouldSnapshot(versions[0], edited, Date.now() + 3_600_000), false);
  const now = Date.parse("2026-12-07T12:00:00Z");
  const many = Array.from({ length: 60 }, (_, i) => ({
    ...versions[0]!,
    key: i + 1,
    savedAt: new Date(now - i * 3 * 3_600_000).toISOString(),
  }));
  const pruned = versionsToPrune(many, now);
  const kept = many.filter((v) => !pruned.includes(v.key));
  assert.ok(kept.length <= 40);
  assert.deepEqual(kept.slice(0, 12).map((v) => v.key), many.slice(0, 12).map((v) => v.key));
  assert.equal(new Set(kept.slice(12).map((v) => v.savedAt.slice(0, 10))).size, kept.length - 12);
});
