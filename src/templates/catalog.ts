import type { DocumentStyle } from "./style.js";
export const TEMPLATES = [
  {
    id: "academica-clasica",
    name: "Académica clásica",
    description: "Serif, azul marino y composición tradicional.",
    accent: "#000080",
    bodyFont: "Libertinus Serif",
    headingFont: "Libertinus Serif",
    bodySizePt: 11.3,
    marginsMm: [25, 25, 23, 25],
  },
  {
    id: "tecnica-minimalista",
    name: "Técnica minimalista",
    description: "Tipografía sans serif y jerarquía limpia para informes.",
    accent: "#253746",
    bodyFont: "Source Sans 3",
    headingFont: "Source Sans 3",
    bodySizePt: 11,
    marginsMm: [24, 24, 24, 24],
  },
  {
    id: "academica-moderna",
    name: "Académica moderna",
    description: "Títulos contemporáneos, detalles verdes y cuerpo serif.",
    accent: "#286155",
    bodyFont: "Libertinus Serif",
    headingFont: "Source Sans 3",
    bodySizePt: 11.3,
    marginsMm: [26, 25, 24, 25],
  },
] as const;
export const COVERS = [
  {
    id: "clasica",
    name: "Clásica centrada",
    description: "Institución, título y autor en una composición centrada.",
  },
  {
    id: "minimalista",
    name: "Minimalista",
    description: "Alineación izquierda y una línea de acento.",
  },
  {
    id: "moderna",
    name: "Moderna",
    description: "Franja vertical, título destacado y datos agrupados.",
  },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];
export type CoverId = (typeof COVERS)[number]["id"];
export interface Presentation {
  templateId: TemplateId;
  coverId: CoverId;
  style?: Partial<DocumentStyle>;
}
export const DEFAULT_PRESENTATION: Presentation = {
  templateId: "academica-clasica",
  coverId: "clasica",
};
export function isTemplateId(value: unknown): value is TemplateId {
  return TEMPLATES.some((t) => t.id === value);
}
export function isCoverId(value: unknown): value is CoverId {
  return COVERS.some((c) => c.id === value);
}
export function getTemplate(id: TemplateId) {
  return TEMPLATES.find((t) => t.id === id)!;
}
export function getCover(id: CoverId) {
  return COVERS.find((c) => c.id === id)!;
}
