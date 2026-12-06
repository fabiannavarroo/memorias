import { academicFixture, tinyPng } from "./academic-fixture.js";
import type { RichNode } from "../src/domain/project.js";
export function scholarlyFixture(long = false) {
  const p = academicFixture();
  p.title = "Referencias e índice · ensayo ficticio";
  p.presentation.style = { ...p.presentation.style, numberStart: 7 };
  p.scholarly = {
    references: [
      {
        id: "ref-a",
        author: "Alicia Ejemplo",
        title: "Manual ficticio de ensayo",
        year: "2026",
        publication: "Editorial de demostración",
        url: "https://example.org/manual-ficticio",
        doi: "",
      },
      {
        id: "ref-b",
        author: "Bruno Demostración",
        title: "Artículo ficticio sobre mediciones",
        year: "2025",
        publication: "Revista de pruebas",
        url: "",
        doi: "10.1234/ejemplo-ficticio",
      },
    ],
    bibliography: true,
    toc: true,
    tocDepth: 3,
    sectionNumbers: true,
    numberObjects: true,
    pageLimit: 2,
  };
  p.content.content![0] = {
    type: "heading",
    attrs: { id: "inicio", level: 1 },
    content: [{ type: "text", text: "Introducción del ensayo" }],
  };
  p.content.content!.splice(1, 0, {
    type: "paragraph",
    attrs: { id: "refs-intro" },
    content: [
      { type: "text", text: "Consulta bibliográfica " },
      {
        type: "citation",
        attrs: { id: "cite-a", referenceId: "ref-a", locator: "p. 12" },
      },
      { type: "text", text: " y referencia a " },
      {
        type: "crossReference",
        attrs: { id: "xref-image", targetId: "imagen" },
      },
      { type: "text", text: ", " },
      {
        type: "crossReference",
        attrs: { id: "xref-table", targetId: "tabla" },
      },
      { type: "text", text: " y " },
      {
        type: "crossReference",
        attrs: { id: "xref-section", targetId: "resultados" },
      },
    ],
  });
  p.content.content!.push(
    { type: "pageBreak", attrs: { id: "break-resultados" } },
    {
      type: "heading",
      attrs: { id: "resultados", level: 1 },
      content: [{ type: "text", text: "Resultados ficticios" }],
    },
    {
      type: "heading",
      attrs: { id: "detalle", level: 2 },
      content: [{ type: "text", text: "Detalle del procedimiento" }],
    },
    {
      type: "paragraph",
      attrs: { id: "cite-second-p" },
      content: [
        { type: "text", text: "Segunda fuente " },
        {
          type: "citation",
          attrs: { id: "cite-b", referenceId: "ref-b", locator: "" },
        },
      ],
    },
    {
      type: "academicBlock",
      attrs: {
        id: "second-image",
        data: {
          kind: "image",
          image: { ...tinyPng },
          alt: "Segunda imagen ficticia",
          caption: "Segunda figura de ensayo",
          widthPercent: 25,
          align: "left",
        },
      },
    },
    {
      type: "academicBlock",
      attrs: {
        id: "second-table",
        data: {
          kind: "table",
          title: "Segunda tabla ficticia",
          caption: "Valores de demostración",
          header: true,
          cells: [
            ["X", "Y"],
            ["1", "2"],
          ],
          widths: [50, 50],
          aligns: ["left", "right"],
        },
      },
    },
  );
  if (long) {
    const nodes: RichNode[] = [];
    for (let i = 1; i <= 75; i++) {
      nodes.push(
        {
          type: "heading",
          attrs: { id: `long-${i}`, level: i % 3 === 0 ? 2 : 1 },
          content: [
            {
              type: "text",
              text: `Apartado ${i} · comprobación ficticia del índice paginado y sus destinos`,
            },
          ],
        },
        {
          type: "paragraph",
          attrs: { id: `para-${i}` },
          content: [
            {
              type: "text",
              text:
                `Párrafo ${i}. ` +
                "Texto de demostración para comprobar páginas reales, sin estimaciones. ".repeat(
                  5,
                ),
            },
          ],
        },
      );
    }
    p.content.content!.push(...nodes);
  }
  p.content.content!.push({
    type: "paragraph",
    attrs: { id: "last-phase5" },
    content: [
      { type: "text", text: "FIN-FASE-5 · datos exclusivamente ficticios." },
    ],
  });
  return p;
}
