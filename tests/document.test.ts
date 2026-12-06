import { test } from "node:test";
import assert from "node:assert/strict";
import { paginationFixture } from "../src/fixtures/pagination.js";
import { escapeHtml, renderDocument } from "../src/pdf/render.js";
const fixture = () =>
  paginationFixture({
    id: "image-demo",
    mime: "image/png",
    dataUrl: "data:image/png;base64,AA==",
    alt: "Prueba",
  });
test("Los datos y bloques se conservan en una copia editable", () => {
  const doc = fixture();
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc);
  const ids = doc.blocks.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  const chart = doc.blocks.find((b) => b.type === "chart");
  assert.ok(chart?.type === "chart");
  assert.deepEqual(chart.values, [2, 4, null, 7, 6, 9]);
});
test("Cambiar la presentación no altera el contenido", () => {
  const doc = fixture();
  const before = JSON.stringify(doc.blocks);
  const changed = {
    ...doc,
    presentation: {
      ...doc.presentation,
      accent: "#800020",
      templateId: "otra",
    },
  };
  renderDocument(changed, "", "", "");
  assert.equal(JSON.stringify(changed.blocks), before);
});
test("El texto del usuario se escapa en cuerpo, metadatos y atributos", () => {
  assert.equal(
    escapeHtml("<script>\"&'</script>"),
    "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;",
  );
  const doc = fixture();
  doc.metadata.title = "<script>alert(1)</script>";
  doc.blocks.push({
    id: '" onfocus="evil',
    type: "paragraph",
    text: "<img src=x onerror=evil()>",
  });
  const html = renderDocument(doc, "", "", "");
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("&lt;img src=x"));
  assert.ok(html.includes('id="&quot; onfocus=&quot;evil"'));
});
test("Se rechazan imágenes remotas y medidas de estilo inválidas", () => {
  const doc = fixture();
  doc.resources[0]!.dataUrl = "https://example.com/imagen.png";
  assert.throws(() => renderDocument(doc, "", "", ""), /local inválido/);
  const color = fixture();
  color.presentation.accent = "red; } body {display:none";
  assert.throws(() => renderDocument(color, "", "", ""), /Color inválido/);
  const margins = fixture();
  margins.presentation.marginsMm[0] = NaN;
  assert.throws(() => renderDocument(margins, "", "", ""), /Medidas/);
});
test("Una fórmula incorrecta falla sin modificar el documento", () => {
  const doc = fixture();
  doc.blocks.push({
    id: "incorrecta",
    type: "equation",
    latex: "\\comandoInexistente",
  });
  const original = JSON.stringify(doc);
  assert.throws(() => renderDocument(doc, "", "", ""));
  assert.equal(JSON.stringify(doc), original);
});
