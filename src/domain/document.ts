import type { ScholarlySettings } from "../scholarly/model.js";
import type { DocumentStyle } from "../templates/style.js";
import type { CoverId } from "../templates/catalog.js";
import type { LocalLogo } from "./logo.js";
import type { RichNode } from "./project.js";
/** Contrato inicial. La entrada de proyectos requerirá validación en tiempo de ejecución. */
export interface AcademicDocument {
  schemaVersion: 1;
  scholarly?: ScholarlySettings;
  id: string;
  metadata: {
    title: string;
    createdAt: string;
    updatedAt: string;
    demonstration: boolean;
  };
  institution: { id: string; name: string };
  cover: {
    school: string;
    degree: string;
    subtitle: string;
    authors: string[];
    tutor: string;
    date: string;
    logo?: LocalLogo | null;
    logoSize?: number;
    details?: {
      subject: string;
      studentId: string;
      group: string;
      academicYear: string;
    };
  };
  presentation: {
    style?: DocumentStyle;
    templateId: string;
    coverId?: CoverId;
    accent: string;
    bodySizePt: number;
    marginsMm: [number, number, number, number];
  };
  blocks: DocumentBlock[];
  resources: Resource[];
  references: {
    id: string;
    author: string;
    title: string;
    year: string;
    url?: string;
  }[];
}
export interface Resource {
  id: string;
  mime: "image/png" | "image/jpeg" | "image/webp";
  dataUrl: string;
  alt: string;
}
interface BaseBlock {
  id: string;
}
export type DocumentBlock = BaseBlock &
  (
    | { type: "richText"; content: RichNode }
    | { type: "heading"; level: 1 | 2 | 3; text: string }
    | { type: "paragraph"; text: string }
    | { type: "equation"; latex: string }
    | {
        type: "table";
        caption: string;
        headers: string[];
        rows: string[][];
        wide?: boolean;
      }
    | { type: "figure"; resourceId: string; caption: string }
    | {
        type: "chart";
        caption: string;
        xLabel: string;
        yLabel: string;
        labels: string[];
        values: (number | null)[];
      }
    | { type: "code"; text: string }
    | { type: "pageBreak" }
  );
