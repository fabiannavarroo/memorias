import { getTemplate, type Presentation, type TemplateId } from "./catalog.js";

export const FONTS = ["Libertinus Serif", "Source Sans 3"] as const;
export const COLOR_LABELS = {
  coverColor: "Portada",
  titleColor: "Títulos principales",
  subtitleColor: "Subtítulos",
  textColor: "Texto normal",
  headerColor: "Encabezados",
  footerColor: "Pies de página",
  ruleColor: "Líneas decorativas",
  tableBorderColor: "Bordes de tablas",
  tableHeaderColor: "Fondo de encabezados de tabla",
  captionColor: "Pies de figura",
  linkColor: "Enlaces",
  highlightColor: "Elementos destacados",
} as const;
export type ColorKey = keyof typeof COLOR_LABELS;
export interface DocumentStyle extends Record<ColorKey, string> {
  bodyFont: (typeof FONTS)[number];
  headingFont: (typeof FONTS)[number];
  tableFont: (typeof FONTS)[number];
  captionFont: (typeof FONTS)[number];
  bodySizePt: number;
  h1SizePt: number;
  h2SizePt: number;
  h3SizePt: number;
  lineHeight: number;
  paragraphGapPt: number;
  sectionGapPt: number;
  indentMm: number;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  orientation: "portrait" | "landscape";
  alignment: "left" | "justify";
  headerEnabled: boolean;
  footerEnabled: boolean;
  headerLeft: string | null;
  headerRight: string | null;
  footerLeft: string | null;
  numberPosition: "none" | "left" | "center" | "right";
  numberStart: number;
  firstPageUnnumbered: boolean;
  tableStyle: "academic" | "grid" | "striped";
}
export const NUMBER_RULES = {
  bodySizePt: [8, 24, 0.1],
  h1SizePt: [10, 36, 0.5],
  h2SizePt: [9, 30, 0.5],
  h3SizePt: [8, 24, 0.5],
  lineHeight: [1, 2.5, 0.05],
  paragraphGapPt: [0, 24, 0.5],
  sectionGapPt: [0, 36, 0.5],
  indentMm: [0, 20, 0.5],
  marginTopMm: [10, 45, 1],
  marginRightMm: [10, 45, 1],
  marginBottomMm: [10, 45, 1],
  marginLeftMm: [10, 45, 1],
  numberStart: [1, 999, 1],
} as const;
export const PALETTES = [
  { name: "Azul académico", ink: "#000080", light: "#edf1fa" },
  { name: "Granate", ink: "#74283e", light: "#f7edf0" },
  { name: "Verde", ink: "#286155", light: "#edf5f1" },
  { name: "Negro", ink: "#161616", light: "#eeeeee" },
  { name: "Violeta", ink: "#613f83", light: "#f2edf8" },
  { name: "Tonos neutros", ink: "#49545d", light: "#eef0f2" },
] as const;
export function presetStyle(id: TemplateId): DocumentStyle {
  const t = getTemplate(id),
    minimal = id === "tecnica-minimalista",
    modern = id === "academica-moderna";
  return {
    coverColor: t.accent,
    titleColor: t.accent,
    subtitleColor: t.accent,
    textColor: "#111111",
    headerColor: t.accent,
    footerColor: t.accent,
    ruleColor: modern ? "#cdd4df" : t.accent,
    tableBorderColor: "#222222",
    tableHeaderColor: "#ffffff",
    captionColor: t.accent,
    linkColor: t.accent,
    highlightColor: t.accent,
    bodyFont: t.bodyFont,
    headingFont: t.headingFont,
    tableFont: t.bodyFont,
    captionFont: t.bodyFont,
    bodySizePt: t.bodySizePt,
    h1SizePt: minimal ? 18 : modern ? 20 : 16.8,
    h2SizePt: minimal || modern ? 14 : 13.2,
    h3SizePt: minimal || modern ? 12 : 11.8,
    lineHeight: minimal ? 1.45 : modern ? 1.4 : 1.27,
    paragraphGapPt: minimal ? 8 : modern ? 9 : 7,
    sectionGapPt: 14,
    indentMm: 0,
    marginTopMm: t.marginsMm[0],
    marginRightMm: t.marginsMm[1],
    marginBottomMm: t.marginsMm[2],
    marginLeftMm: t.marginsMm[3],
    orientation: "portrait",
    alignment: minimal ? "left" : "justify",
    headerEnabled: true,
    footerEnabled: true,
    headerLeft: null,
    headerRight: null,
    footerLeft: null,
    numberPosition: "right",
    numberStart: 1,
    firstPageUnnumbered: true,
    tableStyle: "academic",
  };
}
const choices = {
  bodyFont: FONTS,
  headingFont: FONTS,
  tableFont: FONTS,
  captionFont: FONTS,
  orientation: ["portrait", "landscape"],
  alignment: ["left", "justify"],
  numberPosition: ["none", "left", "center", "right"],
  tableStyle: ["academic", "grid", "striped"],
} as const;
export function validateStyle(input: unknown): Partial<DocumentStyle> {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("El estilo no es compatible.");
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    let valid = false;
    if (Object.hasOwn(COLOR_LABELS, k))
      valid = typeof v === "string" && /^#[a-f\d]{6}$/i.test(v);
    else if (Object.hasOwn(NUMBER_RULES, k)) {
      const [min, max] = NUMBER_RULES[k as keyof typeof NUMBER_RULES];
      valid =
        typeof v === "number" &&
        Number.isFinite(v) &&
        v >= min &&
        v <= max &&
        (k !== "numberStart" || Number.isInteger(v));
    } else if (Object.hasOwn(choices, k))
      valid =
        typeof v === "string" &&
        (choices[k as keyof typeof choices] as readonly string[]).includes(v);
    else if (
      ["headerEnabled", "footerEnabled", "firstPageUnnumbered"].includes(k)
    )
      valid = typeof v === "boolean";
    else if (["headerLeft", "headerRight", "footerLeft"].includes(k))
      valid =
        v === null ||
        (typeof v === "string" && v.length <= 60 && !/[\u0000-\u001f]/.test(v));
    if (!valid) throw new Error(`El valor de estilo «${k}» no es válido.`);
    out[k] = v;
  }
  return out as Partial<DocumentStyle>;
}
export function resolveStyle(presentation: Presentation): DocumentStyle {
  const chosen = validateStyle(presentation.style ?? {});
  const style = { ...presetStyle(presentation.templateId), ...chosen };
  // Sin color de portada propio, la portada sigue el de los títulos, como antes.
  if (!chosen.coverColor) style.coverColor = style.titleColor;
  return style;
}
/** Only validated primitives and local font names enter CSS, shared by screen and PDF. */
export function styleVariables(p: Presentation): Record<string, string> {
  const s = resolveStyle(p);
  return {
    "--doc-accent": s.titleColor,
    "--doc-cover": s.coverColor,
    "--doc-subtitle": s.subtitleColor,
    "--doc-text": s.textColor,
    "--doc-header": s.headerColor,
    "--doc-footer": s.footerColor,
    "--doc-rule": s.ruleColor,
    "--doc-table-border": s.tableBorderColor,
    "--doc-table-header": s.tableHeaderColor,
    "--doc-caption": s.captionColor,
    "--doc-link": s.linkColor,
    "--doc-highlight": s.highlightColor,
    "--doc-body-font": `"${s.bodyFont}"`,
    "--doc-heading-font": `"${s.headingFont}"`,
    "--doc-table-font": `"${s.tableFont}"`,
    "--doc-caption-font": `"${s.captionFont}"`,
    "--doc-body-size": `${s.bodySizePt}pt`,
    "--doc-h1": `${s.h1SizePt}pt`,
    "--doc-h2": `${s.h2SizePt}pt`,
    "--doc-h3": `${s.h3SizePt}pt`,
    "--doc-line-height": String(s.lineHeight),
    "--doc-align": s.alignment,
    "--doc-paragraph-gap": `${s.paragraphGapPt}pt`,
    "--doc-section-gap": `${s.sectionGapPt}pt`,
    "--doc-indent": `${s.indentMm}mm`,
    "--doc-editor-side": `${s.marginLeftMm}mm`,
    "--doc-editor-top": `${s.marginTopMm}mm`,
    "--doc-editor-bottom": `${s.marginBottomMm}mm`,
    "--doc-editor-right": `${s.marginRightMm}mm`,
    "--doc-page-width": s.orientation === "portrait" ? "210mm" : "297mm",
    "--doc-content-width": `${(s.orientation === "portrait" ? 210 : 297) - s.marginLeftMm - s.marginRightMm}mm`,
    "--doc-cover-height": `${Math.min(245, (s.orientation === "portrait" ? 297 : 210) - s.marginTopMm - s.marginBottomMm - 2)}mm`,
  };
}
