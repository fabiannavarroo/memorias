import { scholarlyFixture } from "./scholarly-fixture.js";
import type { RichNode } from "../src/domain/project.js";
export function stabilityFixture() {
  const p = scholarlyFixture();
  p.title = "Estabilidad · documento largo ficticio";
  p.scholarly.pageLimit = 50;
  p.scholarly.references = Array.from({ length: 20 }, (_, i) => ({
    ...p.scholarly.references[i % 2]!,
    id: `fuente-${i + 1}`,
    author: `Autor ficticio ${i + 1}`,
    title: `Publicación de ensayo ${i + 1}`,
  }));
  // Keep the original citations valid while expanding the bibliography.
  p.scholarly.references[0]!.id = "ref-a";
  p.scholarly.references[1]!.id = "ref-b";
  const nodes: RichNode[] = [];
  for (let i = 1; i <= 100; i++) {
    nodes.push({
      type: "heading",
      attrs: { id: `stress-${i}`, level: 1 },
      content: [
        {
          type: "text",
          text: `Capítulo de ensayo ${i}: continuidad y paginación`,
        },
      ],
    });
    for (let j = 1; j <= 4; j++)
      nodes.push({
        type: "paragraph",
        attrs: { id: `stress-p-${i}-${j}` },
        content: [
          {
            type: "text",
            text:
              `MARCADOR-${i}-${j}. ` +
              "Este texto ficticio comprueba que la edición, el guardado y la exportación mantienen el contenido completo del documento. ".repeat(
                7,
              ),
          },
        ],
      });
    nodes.push({
      type: "paragraph",
      attrs: { id: `stress-cite-${i}` },
      content: [
        { type: "text", text: "Fuente de demostración " },
        {
          type: "citation",
          attrs: {
            id: `stress-c-${i}`,
            referenceId: p.scholarly.references[(i - 1) % 20]!.id,
            locator: "",
          },
        },
      ],
    });
    if (i % 10 === 0)
      nodes.push({
        type: "academicBlock",
        attrs: {
          id: `stress-math-${i}`,
          data: {
            kind: "formula",
            latex: "\\sum_{k=1}^{n}k=\\frac{n(n+1)}{2}",
            display: true,
          },
        },
      });
    if (i % 25 === 0)
      nodes.push({
        type: "academicBlock",
        attrs: {
          id: `stress-table-${i}`,
          data: {
            kind: "table",
            title: `Tabla extensa ${i}`,
            caption: "Valores exclusivamente ficticios",
            header: true,
            widths: [25, 25, 25, 25],
            aligns: ["left", "right", "right", "left"],
            cells: [
              ["Registro", "Medida", "Control", "Descripción"],
              ...Array.from({ length: 180 }, (_, j) => [
                `FILA-${i}-${j + 1}`,
                `${j},25`,
                j % 3 ? "42" : "",
                "Dato de prueba",
              ]),
            ],
          },
        },
      });
  }
  p.content.content!.push(...nodes, {
    type: "paragraph",
    attrs: { id: "stress-final" },
    content: [{ type: "text", text: "FIN-ESTABILIDAD-6" }],
  });
  return p;
}
