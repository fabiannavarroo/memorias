import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clipboardPayload,
  prepareClipboard,
  clipboardPlain,
} from "../src/editor/clipboard.js";
import { referenceContext } from "../src/scholarly/model.js";
import { scholarlyFixture } from "./scholarly-fixture.js";
test("El portapapeles transfiere fichas entre documentos sin sobrescribir conflictos", () => {
  const p = scholarlyFixture(),
    ctx = referenceContext(p.content, p.scholarly),
    source = clipboardPayload(
      { content: p.content.content! },
      p.id,
      "copy",
      ctx,
    );
  const original = structuredClone(p.scholarly.references);
  original[0]!.title = "Título diferente en destino";
  const pasted = prepareClipboard(
    source,
    crypto.randomUUID(),
    original,
    new Set(),
  );
  assert.equal(pasted.references.length, 3);
  assert.equal(pasted.references[0]!.title, "Título diferente en destino");
  assert.deepEqual(p.scholarly.references, ctx.settings.references);
  const nodes = pasted.slice.content as typeof p.content.content;
  const cite = nodes!
    .flatMap((n) => n.content ?? [])
    .find((n) => n.type === "citation")!;
  assert.equal(cite.attrs!.referenceId, pasted.references[2]!.id);
  assert.notEqual(cite.attrs!.referenceId, "ref-a");
  const plain = clipboardPlain(p.content.content!, ctx);
  assert.match(plain, /Figura 1/);
  assert.match(plain, /REG-001/);
  assert.match(plain, /x\^\{2\}/);
  assert.doesNotMatch(plain, /Elemento académico/);
});
test("El pegado parcial entre documentos marca un destino ausente y rechaza metadatos manipulados", () => {
  const p = scholarlyFixture(),
    ctx = referenceContext(p.content, p.scholarly);
  const source = clipboardPayload(
    { content: [p.content.content![1]!] },
    p.id,
    "copy",
    ctx,
  );
  const result = prepareClipboard(source, crypto.randomUUID(), [], new Set());
  assert.match(JSON.stringify(result.slice), /missing-/);
  const invalid = JSON.parse(source) as Record<string, unknown>;
  invalid.references = [...p.scholarly.references, p.scholarly.references[0]];
  assert.throws(
    () => prepareClipboard(JSON.stringify(invalid), p.id, [], new Set()),
    /duplicadas/,
  );
  assert.throws(
    () =>
      prepareClipboard(" ".repeat(8 * 1024 * 1024 + 1), p.id, [], new Set()),
    /8 MB/,
  );
});
