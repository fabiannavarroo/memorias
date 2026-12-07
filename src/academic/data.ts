import { FORMULA_PARTS } from "./formulas.js";
import { isLocalLogo, type LocalLogo } from "../domain/logo.js";
export type AcademicKind = "formula" | "table" | "image" | "chart";
export interface FormulaData {
  kind: "formula";
  latex: string;
  display: boolean;
  structure?: { part: number; fields: string[] };
}
export interface TableData {
  kind: "table";
  title: string;
  caption: string;
  cells: string[][];
  header: boolean;
  widths: number[];
  aligns: ("left" | "center" | "right")[];
  /** Sin «Tabla N.» aunque la numeración esté activada. */
  unnumbered?: boolean;
}
export interface ImageData {
  kind: "image";
  image: LocalLogo;
  alt: string;
  caption: string;
  widthPercent: number;
  align: "left" | "center" | "right";
  /** Alineación del pie; si falta, se centra. */
  captionAlign?: "left" | "center" | "right";
  /** Sin «Figura N.» aunque la numeración esté activada. */
  unnumbered?: boolean;
  /**
   * Texto al lado: true lo fuerza, false lo impide y sin valor se decide solo
   * (las figuras estrechas se colocan a un lado; ver `flowLayout`).
   */
  wrap?: boolean;
}
export interface ChartData {
  kind: "chart";
  chartType:
    | "line"
    | "area"
    | "bar"
    | "barStacked"
    | "barHorizontal"
    | "scatter"
    | "pie"
    | "doughnut"
    | "barError"
    | "lineError";
  title: string;
  caption: string;
  xLabel: string;
  yLabel: string;
  xUnit: string;
  yUnit: string;
  data: string[][];
  decimal: "." | ",";
  colors: string[];
  legend: boolean;
  xScale: "value" | "log";
  yScale: "value" | "log";
  /** Sin «Figura N.» aunque la numeración esté activada. */
  unnumbered?: boolean;
  /** Ancho en % de la línea; si falta, ocupa todo el ancho. */
  widthPercent?: number;
  align?: "left" | "center" | "right";
  captionAlign?: "left" | "center" | "right";
  wrap?: boolean;
}
export type AcademicData = FormulaData | TableData | ImageData | ChartData;
export const CHART_TYPES = [
  "line",
  "area",
  "bar",
  "barStacked",
  "barHorizontal",
  "scatter",
  "pie",
  "doughnut",
  "barError",
  "lineError",
] as const;
/** Con barras de error: cada serie va seguida de su columna «± error». */
export const isErrorChart = (type: ChartData["chartType"]) =>
  type === "barError" || type === "lineError";
/** Quesito y anillo usan la primera serie y no tienen ejes. */
export const isPieChart = (type: ChartData["chartType"]) =>
  type === "pie" || type === "doughnut";
export const KIND_LABELS = {
  formula: "Fórmula",
  table: "Tabla",
  image: "Imagen",
  chart: "Gráfica",
} as const;
export function stringValue(v: unknown, max = 500): string {
  if (
    typeof v !== "string" ||
    v.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)
  )
    throw Error("Texto no compatible o demasiado largo.");
  return v;
}
export function gridValue(v: unknown): string[][] {
  if (
    !Array.isArray(v) ||
    v.length < 1 ||
    v.length > 201 ||
    !Array.isArray(v[0]) ||
    v[0].length < 1 ||
    v[0].length > 12
  )
    throw Error("La tabla admite entre 1 y 201 filas y entre 1 y 12 columnas.");
  const cols = v[0].length;
  return v.map((row) => {
    if (!Array.isArray(row) || row.length !== cols)
      throw Error("Todas las filas deben tener el mismo número de columnas.");
    return row.map((x) => stringValue(x, 2000));
  });
}
function pick<T extends string>(v: unknown, choices: readonly T[]): T {
  if (typeof v !== "string" || !choices.includes(v as T))
    throw Error("Opción académica no compatible.");
  return v as T;
}
function bool(v: unknown): boolean {
  if (typeof v !== "boolean") throw Error("Opción no compatible.");
  return v;
}
function num(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
    throw Error("Medida académica fuera de rango.");
  return v;
}
export function chartNumbers(d: ChartData): {
  labels: string[];
  series: {
    name: string;
    values: (number | null)[];
    /** Margen de error (±) de cada valor, en las gráficas con error. */
    errors?: (number | null)[];
  }[];
  x: (number | null)[];
} {
  const pattern =
    d.decimal === ","
      ? /^[+-]?(?:\d+(?:,\d*)?|,\d+)(?:[eE][+-]?\d+)?$/
      : /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const parse = (v: string): number | null => {
    if (!v.trim()) return null;
    if (!pattern.test(v.trim()))
      throw Error(
        `«${v.slice(0, 40)}» no es un número con el separador decimal seleccionado. No se convierte automáticamente.`,
      );
    const n = Number(v.trim().replace(",", "."));
    if (!Number.isFinite(n)) throw Error("Número fuera de rango.");
    return n;
  };
  const rows = d.data.slice(1),
    labels = rows.map((r) => r[0]!),
    x = rows.map((r) => (d.chartType === "scatter" ? parse(r[0]!) : null));
  const series = d.data[0]!.slice(1).map((name, i) => ({
    name: name || `Serie ${i + 1}`,
    values: rows.map((r) => parse(r[i + 1]!)),
  }));
  if (
    !series.some((s) =>
      s.values.some(
        (n, i) => n !== null && (d.chartType !== "scatter" || x[i] !== null),
      ),
    )
  )
    throw Error(
      "Añade al menos un punto numérico completo. Los campos vacíos se conservan como ausentes.",
    );
  if (
    d.yScale === "log" &&
    series.some((s) => s.values.some((n) => n !== null && n <= 0))
  )
    throw Error("La escala logarítmica Y necesita valores positivos.");
  if (
    d.xScale === "log" &&
    (d.chartType !== "scatter" || x.some((n) => n !== null && n <= 0))
  )
    throw Error(
      "La escala logarítmica X necesita una dispersión con valores positivos.",
    );
  if (isErrorChart(d.chartType)) {
    if (series.length % 2)
      throw Error(
        "En una gráfica con barras de error, cada serie necesita a su derecha una columna con su margen de error (±).",
      );
    const paired = [];
    for (let i = 0; i < series.length; i += 2) {
      const errors = series[i + 1]!.values;
      if (errors.some((e) => e !== null && e < 0))
        throw Error("Los márgenes de error deben ser positivos o cero.");
      paired.push({ ...series[i]!, errors });
    }
    return { labels, series: paired, x };
  }
  if (isPieChart(d.chartType)) {
    const values = series[0]!.values;
    if (values.some((n) => n !== null && n < 0))
      throw Error("Un gráfico de quesito o anillo no admite valores negativos.");
    if (!values.some((n) => n !== null && n > 0))
      throw Error(
        "Un gráfico de quesito o anillo necesita algún valor mayor que cero en la primera serie.",
      );
  }
  return { labels, series, x };
}
export function validateAcademic(value: unknown): AcademicData {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Elemento académico no compatible.");
  const v = value as Record<string, unknown>,
    kind = pick(v.kind, ["formula", "table", "image", "chart"] as const);
  const allowed = {
    formula: ["kind", "latex", "display", "structure"],
    table: [
      "kind",
      "title",
      "caption",
      "cells",
      "header",
      "widths",
      "aligns",
      "unnumbered",
    ],
    image: [
      "kind",
      "image",
      "alt",
      "caption",
      "widthPercent",
      "align",
      "captionAlign",
      "unnumbered",
      "wrap",
    ],
    chart: [
      "kind",
      "chartType",
      "title",
      "caption",
      "xLabel",
      "yLabel",
      "xUnit",
      "yUnit",
      "data",
      "decimal",
      "colors",
      "legend",
      "xScale",
      "yScale",
      "unnumbered",
      "widthPercent",
      "align",
      "captionAlign",
      "wrap",
    ],
  }[kind];
  if (Object.keys(v).some((k) => !allowed.includes(k)))
    throw Error("El elemento contiene datos no permitidos.");
  const unnumbered =
    v.unnumbered === undefined ? {} : bool(v.unnumbered) ? { unnumbered: true } : {};
  const wrap = v.wrap === undefined ? {} : { wrap: bool(v.wrap) };
  const sides = ["left", "center", "right"] as const;
  if (kind === "formula") {
    const latex = stringValue(v.latex, 3000);
    if (
      !latex.trim() ||
      /\\(?:href|url|includegraphics|html\w*|def|gdef|newcommand|renewcommand|let|global|color|textcolor)\b/.test(
        latex,
      )
    )
      throw Error("La fórmula está vacía o usa instrucciones no permitidas.");
    const result: FormulaData = { kind, latex, display: bool(v.display) };
    if (v.structure !== undefined) {
      if (
        !v.structure ||
        typeof v.structure !== "object" ||
        Array.isArray(v.structure)
      )
        throw Error("Estructura matemática inválida.");
      const raw = v.structure as Record<string, unknown>,
        part = Number(raw.part),
        template = FORMULA_PARTS[part];
      if (
        !Number.isInteger(raw.part) ||
        !template ||
        Object.keys(raw).some((k) => !["part", "fields"].includes(k)) ||
        !Array.isArray(raw.fields) ||
        raw.fields.length !== template.labels.length
      )
        throw Error("Estructura matemática inválida.");
      const fields = raw.fields.map((x) => stringValue(x, 200));
      if (template.build(fields) !== latex)
        throw Error("La estructura y su expresión no coinciden.");
      result.structure = { part, fields };
    }
    return result;
  }
  if (kind === "image") {
    if (!isLocalLogo(v.image)) throw Error("La imagen local no es válida.");
    return {
      kind,
      image: v.image,
      alt: stringValue(v.alt),
      caption: stringValue(v.caption),
      widthPercent: num(v.widthPercent, 10, 100),
      align: pick(v.align, ["left", "center", "right"]),
      ...(v.captionAlign !== undefined
        ? { captionAlign: pick(v.captionAlign, ["left", "center", "right"]) }
        : {}),
      ...unnumbered,
      ...wrap,
    };
  }
  if (kind === "table") {
    const cells = gridValue(v.cells),
      n = cells[0]!.length;
    if (
      !Array.isArray(v.widths) ||
      !Array.isArray(v.aligns) ||
      v.widths.length !== n ||
      v.aligns.length !== n
    )
      throw Error("Las columnas de tabla no son compatibles.");
    const widths = v.widths.map((x) => num(x, 1, 100));
    if (Math.abs(widths.reduce((a, b) => a + b, 0) - 100) > 0.1)
      throw Error("Los anchos de columna deben sumar 100 %.");
    return {
      kind,
      title: stringValue(v.title),
      caption: stringValue(v.caption),
      cells,
      header: bool(v.header),
      widths,
      aligns: v.aligns.map((x) => pick(x, ["left", "center", "right"])),
      ...unnumbered,
    };
  }
  const data = gridValue(v.data);
  if (data.length < 2 || data[0]!.length < 2 || data[0]!.length > 5)
    throw Error(
      "La gráfica admite una columna X y entre 1 y 4 series, con al menos una fila de datos.",
    );
  if (
    !Array.isArray(v.colors) ||
    v.colors.length !== data[0]!.length - 1 ||
    v.colors.some((c) => typeof c !== "string" || !/^#[\da-f]{6}$/i.test(c))
  )
    throw Error("Colores de gráfica no compatibles.");
  const result: ChartData = {
    kind,
    chartType: pick(v.chartType, CHART_TYPES),
    title: stringValue(v.title, 160),
    caption: stringValue(v.caption),
    xLabel: stringValue(v.xLabel, 60),
    yLabel: stringValue(v.yLabel, 60),
    xUnit: stringValue(v.xUnit, 30),
    yUnit: stringValue(v.yUnit, 30),
    data,
    decimal: pick(v.decimal, [".", ","]),
    colors: v.colors as string[],
    legend: bool(v.legend),
    xScale: pick(v.xScale, ["value", "log"]),
    yScale: pick(v.yScale, ["value", "log"]),
    ...unnumbered,
    ...(v.widthPercent !== undefined
      ? { widthPercent: num(v.widthPercent, 10, 100) }
      : {}),
    ...(v.align !== undefined ? { align: pick(v.align, sides) } : {}),
    ...(v.captionAlign !== undefined
      ? { captionAlign: pick(v.captionAlign, sides) }
      : {}),
    ...wrap,
  };
  chartNumbers(result);
  return result;
}
export const equalWidths = (n: number) =>
  Array.from({ length: n }, () => 100 / n);
export function newAcademic(kind: AcademicKind): AcademicData {
  if (kind === "formula") return { kind, latex: "\\frac{a}{b}", display: true };
  if (kind === "table")
    return {
      kind,
      title: "",
      caption: "",
      cells: [
        ["", ""],
        ["", ""],
        ["", ""],
      ],
      header: true,
      widths: [50, 50],
      aligns: ["left", "left"],
    };
  if (kind === "image") throw Error("Selecciona una imagen local.");
  return {
    kind,
    chartType: "line",
    title: "",
    caption: "",
    xLabel: "",
    yLabel: "",
    xUnit: "",
    yUnit: "",
    data: [
      ["X", "Serie 1"],
      ["", ""],
    ],
    decimal: ".",
    colors: ["#233f66"],
    legend: true,
    xScale: "value",
    yScale: "value",
  };
}
/** Elementos que se pueden colocar en la hoja: imagen o gráfica. */
export type FigureData = ImageData | ChartData;
/** Ancho, alineación y alineación del pie de una figura (con sus valores por defecto). */
export function figureLayout(d: FigureData): {
  width: number;
  align: "left" | "center" | "right";
  captionAlign: "left" | "center" | "right";
} {
  return {
    width: d.widthPercent ?? 100,
    align: d.align ?? "center",
    captionAlign: d.captionAlign ?? "center",
  };
}
/** Tamaño del lienzo de una gráfica: las reducidas, algo más altas y con textos legibles. */
export function chartCanvas(d: ChartData): { width: number; height: number } {
  const scale = Math.min(1, (d.widthPercent ?? 100) / 100);
  return {
    width: Math.round(640 * Math.max(0.6, scale)),
    height: Math.round(340 * Math.max(0.8, scale)),
  };
}
/** Si las figuras de una fila dejan menos de esto, el texto empieza debajo. */
export const MIN_TEXT_BESIDE = 30;
/** Hasta este ancho una figura se coloca a un lado sin tener que pedirlo. */
export const AUTO_WRAP = 60;
type FlowNode = { type: string; attrs?: { data?: unknown } | null };
export interface FlowFloat {
  float: "left" | "right";
  width: number;
}
/**
 * Colocación de las figuras del documento (índices de bloque de primer nivel):
 * cuáles flotan con el texto alrededor y delante de qué bloques el texto debe
 * empezar por debajo. Es la misma regla para el editor y los dos PDF.
 *
 * - Una figura estrecha (≤ 60 %) alineada a un lado flota hacia ese lado.
 * - Centrada, flota solo si tiene al lado otra figura estrecha, para que
 *   queden juntas; sola sigue centrada en su línea.
 * - «Texto al lado» activado lo fuerza (si no ocupa todo el ancho); desactivado
 *   lo impide.
 */
export function flowLayout(nodes: readonly FlowNode[]): {
  floats: Map<number, FlowFloat>;
  clear: Set<number>;
} {
  const figure = (i: number): FigureData | null => {
    const n = nodes[i],
      d = n?.attrs?.data as AcademicData | undefined;
    return n?.type === "academicBlock" && (d?.kind === "image" || d?.kind === "chart")
      ? d
      : null;
  };
  const candidate = (d: FigureData | null) => {
    if (!d || d.wrap === false) return false;
    const width = figureLayout(d).width;
    return width < 100 && (d.wrap === true || width <= AUTO_WRAP);
  };
  const floats = new Map<number, FlowFloat>();
  nodes.forEach((_, i) => {
    const d = figure(i);
    if (!candidate(d)) return;
    const { width, align } = figureLayout(d!);
    if (align !== "center") floats.set(i, { float: align, width });
    else if (d!.wrap === true || candidate(figure(i - 1)) || candidate(figure(i + 1)))
      floats.set(i, { float: "left", width });
  });
  const clear = new Set<number>();
  let used = 0;
  nodes.forEach((_, i) => {
    const f = floats.get(i);
    if (f) {
      used += f.width;
      return;
    }
    if (used > 100 - MIN_TEXT_BESIDE) clear.add(i);
    used = 0;
  });
  return { floats, clear };
}
