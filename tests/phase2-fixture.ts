import {
  createProject,
  type Project,
  type RichNode,
} from "../src/domain/project.js";
export function phase2Fixture(): Project {
  const project = createProject(
    "Memoria demostrativa · Fase 2",
    "Alex Ejemplo · persona ficticia",
    "Institución ficticia de pruebas",
  );
  project.cover = {
    ...project.cover,
    school: "Escuela de demostración",
    degree: "Grado de ejemplo",
    subject: "Asignatura de prueba",
    studentId: "DEMO-204",
    group: "Grupo de prueba",
    academicYear: "2026–2027",
    subtitle: "Datos ficticios para comprobar la conservación del contenido",
    tutor: "Tutoría demostrativa",
  };
  const paragraph = (id: string, text: string): RichNode => ({
    type: "paragraph",
    attrs: { id, textAlign: null },
    content: [{ type: "text", text }],
  });
  project.content = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { id: "intro", level: 1, textAlign: null },
        content: [{ type: "text", text: "1. Introducción demostrativa" }],
      },
      {
        type: "paragraph",
        attrs: { id: "format", textAlign: null },
        content: [
          {
            type: "text",
            text: "Texto con formato conservado: ",
            marks: [{ type: "bold" }],
          },
          { type: "text", text: "cursiva, ", marks: [{ type: "italic" }] },
          { type: "text", text: "subrayado", marks: [{ type: "underline" }] },
          {
            type: "text",
            text: " y caracteres españoles: á, é, í, ó, ú, ü, ñ.",
          },
        ],
      },
      {
        type: "bulletList",
        attrs: { id: "list" },
        content: [
          {
            type: "listItem",
            attrs: { id: "item" },
            content: [
              paragraph("item-p", "Un elemento que no puede desaparecer."),
            ],
          },
        ],
      },
      {
        type: "blockquote",
        attrs: { id: "quote" },
        content: [paragraph("quote-p", "Cita exclusivamente demostrativa.")],
      },
      {
        type: "codeBlock",
        attrs: { id: "code", language: null },
        content: [
          { type: "text", text: 'const ejemplo = "Texto que se conserva";' },
        ],
      },
      {
        type: "paragraph",
        attrs: { id: "link", textAlign: null },
        content: [
          {
            type: "text",
            text: "Referencia de prueba",
            marks: [
              {
                type: "link",
                attrs: {
                  href: "https://example.org",
                  target: "_blank",
                  rel: "noopener noreferrer",
                  class: null,
                },
              },
            ],
          },
        ],
      },
      ...Array.from({ length: 10 }, (_, i) =>
        paragraph(
          `paragraph-${i + 1}`,
          `Párrafo ${i + 1}. ` +
            "Este contenido es demostrativo y no procede de la memoria de referencia. Cambiar universidad, portada o plantilla debe conservar cada palabra, formato y apartado. ".repeat(
              3,
            ),
        ),
      ),
      { type: "pageBreak", attrs: { id: "break" } },
      {
        type: "heading",
        attrs: { id: "closing", level: 2, textAlign: null },
        content: [{ type: "text", text: "2. Comprobación final" }],
      },
      paragraph(
        "end",
        "FIN-FASE-2. Todos los datos de este documento son ficticios.",
      ),
    ],
  };
  return project;
}
