import { test } from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { validateContent, validateProject } from "../src/domain/project.js";
import { validateAcademic, chartNumbers } from "../src/academic/data.js";
import { parseDelimited } from "../src/academic/delimited.js";
import { academicHtml } from "../src/academic/render.js";
import { exportBackup, importBackup } from "../src/transfer/backup.js";
import {
  ProjectDatabase,
  LocalRepository,
} from "../src/persistence/repository.js";
import { academicFixture, demoChart } from "./academic-fixture.js";

test("Los elementos académicos se guardan y recuperan con sus datos exactos y copias independientes", async () => {
  const p = academicFixture(),
    repo = new LocalRepository(
      new ProjectDatabase(`academic-${crypto.randomUUID()}`),
    );
  try {
    await repo.create(p);
    const loaded = await repo.get(p.id);
    assert.deepEqual(loaded.content, p.content);
    const decoded = importBackup(exportBackup(loaded));
    assert.deepEqual(decoded.content, p.content);
    assert.notEqual(decoded.id, p.id);
    assert.equal(decoded.schemaVersion, 6);
  } finally {
    await repo.db.delete();
  }
});
test("CSV y Excel conservan comillas, saltos, vacíos, caracteres y fórmulas como texto", () => {
  assert.deepEqual(
    parseDelimited(
      '\uFEFFNombre;Valor\r\n"A; B";"1,25"\r\n"dos\nfilas";"comilla ""doble"""\r\n=SUMA(A1:A2);\r\n',
      ";",
    ),
    [
      ["Nombre", "Valor"],
      ["A; B", "1,25"],
      ["dos\nfilas", 'comilla "doble"'],
      ["=SUMA(A1:A2)", ""],
    ],
  );
  assert.deepEqual(parseDelimited("A\tB\n1\t\n2\t3", "\t"), [
    ["A", "B"],
    ["1", ""],
    ["2", "3"],
  ]);
  for (const source of ["a;b\n1", '"sin cerrar;a', '"a"extra;b', 'a"b;c'])
    assert.throws(() => parseDelimited(source, ";"));
  assert.throws(() => parseDelimited("a\n".repeat(203), ";"));
});
test("Las gráficas mantienen ausencias y exigen separador decimal explícito y escalas válidas", () => {
  const d = demoChart();
  assert.deepEqual(chartNumbers(d).series[0]?.values, [2, null, 6, 8]);
  const comma = {
    ...d,
    decimal: "," as const,
    data: [
      ["X", "A"],
      ["1", "1,25"],
      ["2", ""],
    ],
    colors: ["#233f66"],
  };
  assert.deepEqual(chartNumbers(comma).series[0]?.values, [1.25, null]);
  assert.throws(() => chartNumbers({ ...comma, decimal: "." }));
  assert.throws(() =>
    validateAcademic({
      ...d,
      yScale: "log",
      data: [
        ["X", "A", "B"],
        ["1", "0", "2"],
      ],
    }),
  );
  assert.throws(() =>
    validateAcademic({
      ...d,
      data: [
        ["X", "A"],
        ["1", "=2+2"],
      ],
      colors: ["#233f66"],
    }),
  );
  const scatter = chartNumbers(demoChart("scatter"));
  assert.equal(scatter.x[1], 2);
  assert.equal(scatter.series[0]?.values[1], null);
});
test("La validación rechaza nodos académicos incompletos, recursos remotos y datos enormes", () => {
  for (const data of [
    {
      kind: "image",
      image: { name: "x", dataUrl: "https://example.org/a.png" },
      alt: "",
      caption: "",
      widthPercent: 50,
      align: "center",
    },
    {
      kind: "formula",
      latex: "\\includegraphics{https://example.org/x}",
      display: true,
    },
    {
      kind: "table",
      title: "",
      caption: "",
      cells: [["a", "b"]],
      header: true,
      widths: [100],
      aligns: ["left"],
    },
    { ...demoChart(), colors: ["red", "blue"] },
  ])
    assert.throws(() => validateAcademic(data));
  assert.throws(() =>
    validateContent({
      type: "doc",
      content: [
        {
          type: "academicBlock",
          attrs: { data: { kind: "formula", latex: "x", display: false } },
        },
      ],
    }),
  );
  const p = academicFixture();
  const v = structuredClone(p);
  v.content.content![0]!.attrs = { id: "bad", data: demoChart() };
  assert.throws(() => validateProject(v));
});
test("La representación escapa tablas y pies y produce matemáticas y gráficas vectoriales", () => {
  const p = academicFixture(),
    table = p.content.content![3]!.attrs!.data!;
  if (table.kind !== "table") throw Error("fixture");
  table.cells[1]![0] = "<script>no</script>";
  const html = academicHtml(table);
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("<thead>"));
  assert.ok(!html.includes("<script>"));
  assert.ok(
    academicHtml({
      kind: "formula",
      latex: "\\frac{a}{b}",
      display: true,
    }).includes("katex"),
  );
  assert.throws(() =>
    academicHtml({
      kind: "formula",
      latex: "\\comandoInexistente{",
      display: true,
    }),
  );
  for (const type of ["line", "bar", "scatter"] as const) {
    const svg = academicHtml(demoChart(type));
    assert.ok(svg.includes("<svg"));
    assert.ok(!svg.includes("<script"));
    assert.ok(!svg.includes("<image"));
  }
});
test("Los documentos de fase 3 se migran sin reescribir y se respaldan antes de guardar", async () => {
  const repo = new LocalRepository(
    new ProjectDatabase(`phase4-migrate-${crypto.randomUUID()}`),
  );
  const p = academicFixture();
  p.content = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Anterior" }] },
    ],
  };
  const old = {
    ...Object.fromEntries(
      Object.entries(p).filter(([key]) => key !== "scholarly"),
    ),
    schemaVersion: 4,
  };
  try {
    await repo.db.table("documents").add(old);
    const loaded = await repo.get(p.id);
    assert.equal(Number((await repo.db.documents.get(p.id))?.schemaVersion), 4);
    await repo.save(loaded, 0);
    assert.deepEqual(
      (await repo.db.legacyBackups.get(`${p.id}:4`))?.original,
      old,
    );
    assert.deepEqual(
      importBackup(
        JSON.stringify({
          format: "memorias-project",
          formatVersion: 3,
          project: old,
        }),
      ).content,
      p.content,
    );
  } finally {
    await repo.db.delete();
  }
});

test("Las fórmulas en línea conservan marcas permitidas y los títulos de gráfica son texto seguro", () => {
  const content = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "inlineFormula",
            attrs: {
              id: "math-marked",
              data: { kind: "formula", latex: "x^2", display: false },
            },
            marks: [{ type: "bold" }],
          },
        ],
      },
    ],
  };
  assert.equal(
    validateContent(content).content?.[0]?.content?.[0]?.marks?.[0]?.type,
    "bold",
  );
  const d = { ...demoChart(), title: "<script>sin ejecutar</script>" };
  assert.ok(!academicHtml(d).includes("<script>"));
});
test("Los nuevos tipos de gráfica se dibujan y el quesito rechaza valores negativos", () => {
  for (const chartType of [
    "area",
    "barStacked",
    "barHorizontal",
    "pie",
    "doughnut",
  ] as const)
    assert.match(academicHtml({ ...demoChart(), chartType }), /<svg/);
  // Sin el párrafo repetido con los nombres de los ejes.
  assert.doesNotMatch(academicHtml(demoChart()), /chart-axes/);
  const pie = {
    ...demoChart(),
    chartType: "pie" as const,
    decimal: "." as const,
    data: [
      ["Sector", "Valor"],
      ["A", "-2"],
      ["B", "5"],
    ],
    colors: ["#233f66"],
  };
  assert.throws(() => chartNumbers(pie), /negativos/);
});
test("El texto matemático copiado se convierte en LaTeX válido", async () => {
  const { textToLatex, looksLikeMath } = await import(
    "../src/academic/unicode-latex.js"
  );
  assert.equal(
    textToLatex("(x − 3)/(−1) > (x − 3)/1"),
    "\\frac{x - 3}{-1} > \\frac{x - 3}{1}",
  );
  assert.equal(
    textToLatex("(−∞, −3] ∪ [3, ∞)"),
    "(-\\infty, -3] \\cup [3, \\infty)",
  );
  assert.equal(textToLatex("x⁴ − 13x²"), "x^{4} - 13x^{2}");
  assert.equal(textToLatex("ℝ ∖ {1}"), "\\mathbb{R} \\setminus \\{1\\}");
  assert.equal(textToLatex("∀ x ∈ ℕ"), "\\forall x \\in \\mathbb{N}");
  assert.ok(looksLikeMath("−x + 3 > x − 3"));
  assert.ok(!looksLikeMath("Los denominadores son constantes."));
});
test("Los símbolos que falten en la fuente del PDF usan la de respaldo", async () => {
  const { symbolRuns } = await import("../src/browser-pdf/symbols.js");
  const latin = (font: string | null, cp: number) =>
    font === null ? cp < 0x250 : font === "S" ? cp !== 0x211d : true;
  assert.deepEqual(symbolRuns("x⁴ ≤ ℝ", latin, "S", "D"), [
    { text: "x", font: null },
    { text: "4", font: null, sup: true },
    { text: " ", font: null },
    { text: "≤", font: "S" },
    { text: " ", font: null },
    { text: "R", font: "D" },
  ]);
});
test("Las gráficas con barras de error emparejan cada serie con su margen", () => {
  const chart = {
    ...demoChart(),
    chartType: "barError" as const,
    decimal: "," as const,
    data: [
      ["Ensayo", "A", "± A"],
      ["1", "4", "0,5"],
      ["2", "6", ""],
    ],
    colors: ["#233f66", "#9ca3af"],
  };
  const { series } = chartNumbers(chart);
  assert.deepEqual(series, [{ name: "A", values: [4, 6], errors: [0.5, null] }]);
  assert.match(academicHtml(chart), /<svg/);
  assert.throws(
    () => chartNumbers({ ...chart, data: chart.data.map((r) => r.slice(0, 2)), colors: ["#233f66"] }),
    /margen de error/,
  );
  assert.throws(
    () => chartNumbers({ ...chart, data: [chart.data[0]!, ["1", "4", "-1"]] }),
    /positivos/,
  );
});
test("Las fórmulas pegadas pierden color y enlaces pero conservan su contenido", async () => {
  const { sanitizeLatex } = await import("../src/academic/unicode-latex.js");
  assert.equal(sanitizeLatex("\\textcolor{red}{x^2}+1"), "{x^2}+1");
  assert.equal(sanitizeLatex("{\\color{blue}a}=b"), "{a}=b");
  assert.equal(sanitizeLatex("\\colorbox{yellow}{\\frac{1}{2}}"), "{\\frac{1}{2}}");
  assert.equal(sanitizeLatex("\\href{https://a.es}{\\pi}"), "{\\pi}");
  assert.equal(sanitizeLatex("\\colon x"), "\\colon x");
  validateAcademic({ kind: "formula", latex: sanitizeLatex("\\textcolor{red}{x}"), display: true });
});
test("Las figuras estrechas se colocan solas a un lado y el texto baja si no queda sitio", async () => {
  const { flowLayout, chartCanvas } = await import("../src/academic/data.js");
  const { figureFixture } = await import("./figure-fixture.js");
  const { renderRichText } = await import("../src/pdf/rich-text.js");
  const p = figureFixture();
  const nodes = p.content.content!;
  const index = (id: string) => nodes.findIndex((n) => n.attrs?.id === id);
  const data = (id: string) => nodes[index(id)]!.attrs!.data!;
  const { floats, clear } = flowLayout(nodes);
  assert.deepEqual(floats.get(index("foto-izquierda")), { float: "left", width: 40 });
  assert.equal(floats.get(index("grafica-derecha"))?.float, "right");
  // Centrada y sola, sigue en su línea.
  assert.equal(floats.has(index("grafica-centro")), false);
  // La pareja ocupa el 96 %: el párrafo siguiente empieza debajo.
  assert.ok(clear.has(index("p3")));
  assert.ok(!clear.has(index("p1")));
  const image = (extra: object) => ({
    type: "academicBlock",
    attrs: { data: { ...(data("foto-a") as object), wrap: undefined, ...extra } },
  });
  const auto = (...list: object[]) => flowLayout(list.map((x) => image(x) as never)).floats;
  // Sin pedirlo: estrecha y a un lado flota; centrada solo junto a otra estrecha.
  assert.equal(auto({ widthPercent: 50, align: "right" }).get(0)?.float, "right");
  assert.equal(auto({ widthPercent: 50, align: "center" }).size, 0);
  assert.equal(auto({ widthPercent: 45, align: "center" }, { widthPercent: 45, align: "center" }).size, 2);
  assert.equal(auto({ widthPercent: 75, align: "left" }).size, 0);
  // Activado lo fuerza; desactivado lo impide.
  assert.equal(auto({ widthPercent: 75, align: "left", wrap: true }).size, 1);
  assert.equal(auto({ widthPercent: 40, align: "left", wrap: false }).size, 0);
  assert.equal(auto({ widthPercent: 100, align: "left", wrap: true }).size, 0);
  assert.deepEqual(chartCanvas({ ...(data("grafica-b") as object), widthPercent: 100 } as never), { width: 640, height: 340 });
  assert.ok(chartCanvas(data("grafica-b") as never).height / chartCanvas(data("grafica-b") as never).width > 340 / 640);
  assert.equal((validateAcademic({ ...(data("foto-a") as object), wrap: false }) as { wrap?: boolean }).wrap, false);
  assert.throws(() => validateAcademic({ ...(data("grafica-b") as object), widthPercent: 5 }));
  const html = renderRichText(p.content);
  assert.match(html, /data-wrap="left" style="width:40%"/);
  assert.match(html, /data-wrap="right" style="width:45%"/);
  assert.equal(html.match(/class="float-clear"/g)?.length, 1);
});
