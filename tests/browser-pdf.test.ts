import { test } from "node:test";
import assert from "node:assert/strict";
import { mathSvg, configureMathLoader } from "../src/browser-pdf/math.js";
import { inspectBrowserPdf } from "../src/browser-pdf/inspect.js";
import { PDFDocument, PDFName, PDFString } from "pdf-lib";
configureMathLoader((name) => {
  if (!name.startsWith("@mathjax/mathjax-newcm-font/js/svg/dynamic/"))
    throw Error("Recurso matemático inesperado");
  return import(name);
});
test("Las fórmulas en línea conservan la expresión completa en un único SVG vectorial", async () => {
  const result = await mathSvg("x^{2}+y^{2}=z^{2}", 11.3, false);
  assert.equal((result.svg.match(/<svg\b/g) ?? []).length, 1);
  assert.equal((result.svg.match(/data-mml-node="msup"/g) ?? []).length, 3);
  assert.ok(result.width > 50 && result.height > 10 && result.ascent > 0);
  assert.doesNotMatch(result.svg, /<image|<foreignObject|<script/);
  assert.match(result.svg, /<path/);
});
test("La carga matemática adicional es local y las macros no pasan a otra expresión", async () => {
  const result = await mathSvg("\\mathcal{F}(x)=\\frac{1}{1+x^2}", 12, false);
  assert.match(result.svg, /<path/);
  await mathSvg("\\def\\prueba{x}\\prueba", 12, true);
  await assert.rejects(mathSvg("\\prueba", 12, true), /fórmula/);
});
test("El lector PDF encuentra destinos en árbol de nombres y en diccionario clásico", async () => {
  const doc = await PDFDocument.create();
  const first = doc.addPage(),
    second = doc.addPage();
  doc.catalog.set(
    PDFName.of("Names"),
    doc.context.obj({
      Dests: {
        Kids: [
          {
            Names: [
              PDFString.of("mem-title"),
              [second.ref, PDFName.of("XYZ"), 0, 100, null],
            ],
          },
        ],
      },
    }),
  );
  doc.catalog.set(
    PDFName.of("Dests"),
    doc.context.obj({
      "mem-legacy": [first.ref, PDFName.of("XYZ"), 0, 200, null],
    }),
  );
  const result = await inspectBrowserPdf(await doc.save());
  assert.equal(result.pages, 2);
  assert.equal(result.destinations.get("mem-title"), 1);
  assert.equal(result.destinations.get("mem-legacy"), 0);
});
