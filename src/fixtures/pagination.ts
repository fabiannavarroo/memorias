import type {
  AcademicDocument,
  DocumentBlock,
  Resource,
} from "../domain/document.js";

const prose =
  "Este texto es exclusivamente demostrativo. La evaluación de una memoria académica exige conservar la información, justificar los párrafos y mantener una jerarquía legible. En esta prueba se comprueban la composición, los márgenes y los caracteres españoles: á, é, í, ó, ú, ü, ñ, ¿por qué? y ¡atención! Ningún valor procede del documento de referencia.";
export function paginationFixture(image: Resource): AcademicDocument {
  const blocks: DocumentBlock[] = [
    {
      id: "intro",
      type: "heading",
      level: 1,
      text: "1. Objetivo de la prueba",
    },
    { id: "p1", type: "paragraph", text: prose },
    {
      id: "sub1",
      type: "heading",
      level: 2,
      text: "1.1. Condiciones de composición",
    },
    { id: "p2", type: "paragraph", text: prose },
    {
      id: "sub2",
      type: "heading",
      level: 3,
      text: "1.1.1. Expresión matemática",
    },
    {
      id: "eq1",
      type: "equation",
      latex: String.raw`\begin{aligned} E(\theta)&=\sum_{i=1}^{n}\frac{(y_i-\hat y_i(\theta))^2}{\sigma_i^2}+\lambda\int_0^T\left(\frac{\mathrm d f(t)}{\mathrm d t}\right)^2\,\mathrm d t\\ \hat y_i(\theta)&=\alpha+\beta x_i+\sum_{j=1}^{m}\gamma_j\sin(j\omega x_i),\quad \theta\in\mathbb R^{m+2}\end{aligned}`,
    },
    { id: "p3", type: "paragraph", text: prose },
    {
      id: "flow",
      type: "heading",
      level: 2,
      text: "1.2. Continuidad de párrafos",
    },
    ...Array.from({ length: 6 }, (_, i): DocumentBlock => ({
      id: `flow-${i}`,
      type: "paragraph",
      text: i === 2 ? Array(5).fill(prose).join(" ") : prose,
    })),
    {
      id: "long",
      type: "heading",
      level: 1,
      text: "2. Tabla de varias páginas",
    },
    {
      id: "table-long",
      type: "table",
      caption: "Tabla 1. Registros ficticios para comprobar la continuidad.",
      headers: ["Registro", "Descripción de la muestra", "Valor (u.)"],
      rows: Array.from({ length: 90 }, (_, i) => [
        `REG-${String(i + 1).padStart(3, "0")}`,
        i % 6 === 0
          ? "Muestra demostrativa con una descripción extensa que ocupa varias líneas y debe conservarse unida a su fila."
          : "Muestra ficticia de control",
        `${(i + 1) * 2},50`,
      ]),
    },
    { id: "wide", type: "heading", level: 1, text: "3. Tabla ancha" },
    {
      id: "table-wide",
      type: "table",
      wide: true,
      caption: "Tabla 2. Doce columnas; valores ficticios sin conversión.",
      headers: Array.from({ length: 12 }, (_, i) => `C${i + 1}`),
      rows: Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 12 }, (_, c) => `${r + 1},${c + 1}`),
      ),
    },
    { id: "figures", type: "heading", level: 1, text: "4. Figuras y gráficas" },
    {
      id: "figure",
      type: "figure",
      resourceId: image.id,
      caption:
        "Figura 1. Paisaje geométrico original de prueba; no representa una medición.",
    },
    {
      id: "chart",
      type: "chart",
      caption:
        "Figura 2. Serie ficticia. El valor ausente se conserva como un hueco.",
      xLabel: "Muestra",
      yLabel: "Magnitud (u.)",
      labels: ["A", "B", "C", "D", "E", "F"],
      values: [2, 4, null, 7, 6, 9],
    },
    {
      id: "code-title",
      type: "heading",
      level: 2,
      text: "4.1. Código como texto",
    },
    {
      id: "code",
      type: "code",
      text: "const valores = [2, 4, null, 7, 6, 9];\n// Los valores ausentes no se interpolan.\nconst presentes = valores.filter(valor => valor !== null);",
    },
    { id: "break", type: "pageBreak" },
    {
      id: "closing",
      type: "heading",
      level: 1,
      text: "5. Comprobaciones finales",
    },
    { id: "last", type: "paragraph", text: prose },
    {
      id: "links",
      type: "paragraph",
      text: "FIN-DE-PRUEBA. El salto anterior es explícito. Este documento no certifica ningún formato oficial universitario.",
    },
  ];
  return {
    schemaVersion: 1,
    id: "prueba-paginacion-v1",
    metadata: {
      title: "Prueba de maquetación académica",
      createdAt: "2026-11-17T12:00:00Z",
      updatedAt: "2026-11-17T12:00:00Z",
      demonstration: true,
    },
    institution: {
      id: "demo",
      name: "Universidad de ejemplo · institución ficticia",
    },
    cover: {
      school: "Escuela de Estudios Demostrativos",
      degree: "Informe de validación técnica",
      subtitle: "Documento ficticio · Fase 0",
      authors: ["Alex Ejemplo · persona ficticia"],
      tutor: "Tutoría de demostración",
      date: "17 de noviembre de 2026",
    },
    presentation: {
      templateId: "academica-clasica",
      accent: "#000080",
      bodySizePt: 11.3,
      marginsMm: [25, 25, 23, 25],
    },
    blocks,
    resources: [image],
    references: [],
  };
}
