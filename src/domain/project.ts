import {
  defaultScholarly,
  validateScholarly,
  validId,
  type ScholarlySettings,
} from "../scholarly/model.js";
import { validateAcademic, type AcademicData } from "../academic/data.js";
import { validateStyle } from "../templates/style.js";
import {
  DEFAULT_PRESENTATION,
  isTemplateId,
  isCoverId,
  type Presentation,
} from "../templates/catalog.js";
import {
  isInstitutionId,
  type InstitutionId,
} from "../institutions/catalog.js";
import { isLocalLogo, type LocalLogo } from "./logo.js";
export type NodeKind =
  | "citation"
  | "crossReference"
  | "academicBlock"
  | "inlineFormula"
  | "doc"
  | "paragraph"
  | "heading"
  | "text"
  | "bulletList"
  | "orderedList"
  | "listItem"
  | "blockquote"
  | "codeBlock"
  | "hardBreak"
  | "horizontalRule"
  | "pageBreak";
export type Alignment = "left" | "center" | "right" | "justify";
export interface RichNode {
  type: NodeKind;
  text?: string;
  content?: RichNode[];
  attrs?: {
    data?: AcademicData;
    referenceId?: string;
    targetId?: string;
    locator?: string;
    id?: string | null;
    level?: number;
    textAlign?: Alignment | null;
    start?: number;
    language?: string | null;
    type?: string | null;
  };
  marks?: {
    type:
      | "bold"
      | "italic"
      | "underline"
      | "strike"
      | "code"
      | "link"
      | "textStyle";
    attrs?: {
      href?: string;
      target?: string | null;
      rel?: string | null;
      class?: string | null;
      title?: string | null;
      /** Solo en textStyle: color de letra, resaltado y tamaño normalizados. */
      color?: string | null;
      backgroundColor?: string | null;
      fontSize?: string | null;
    };
  }[];
}
export interface Project {
  schemaVersion: 6;
  scholarly: ScholarlySettings;
  institutionId: InstitutionId;
  presentation: Presentation;
  id: string;
  revision: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  cover: {
    institution: string;
    school: string;
    author: string;
    tutor: string;
    subtitle: string;
    date: string;
    degree: string;
    subject: string;
    studentId: string;
    group: string;
    academicYear: string;
    logo: LocalLogo | null;
    /** Tamaño del logotipo en % del que fija el diseño de portada (40–250). */
    logoSize?: number;
  };
  content: RichNode;
}
/** Los autores de la portada se escriben uno por línea. */
export const MAX_AUTHOR_LENGTH = 600;
export const coverAuthors = (author: string): string[] =>
  author
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
export const MAX_PROJECT_BYTES = 8 * 1024 * 1024;
export class ValidationError extends Error {}
export const GENERIC_VALIDATION =
  "El archivo no es una copia compatible o contiene datos no permitidos.";
const fail = (reason = GENERIC_VALIDATION): never => {
  throw new ValidationError(reason);
};
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return fail();
  return value as Record<string, unknown>;
};
const keys = (value: Record<string, unknown>, allowed: string[]): void => {
  if (Object.keys(value).some((k) => !allowed.includes(k))) fail();
};
/** Color de letra o de resaltado como #rrggbb; cualquier otro valor se descarta. */
export function cssColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/.exec(v);
  if (!rgb || (rgb[4] !== undefined && parseFloat(rgb[4]) === 0)) return null;
  const channels = rgb.slice(1, 4).map(Number);
  if (channels.some((c) => c > 255)) return null;
  return `#${channels.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}
/** Tamaño de letra en puntos enteros entre 8 y 36; acepta pt y px. */
export function cssFontSize(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const m = /^(\d+(?:\.\d+)?)(pt|px)$/.exec(value.trim().toLowerCase());
  if (!m) return null;
  const pt = Math.round(Number(m[1]) * (m[2] === "px" ? 0.75 : 1));
  return pt >= 8 && pt <= 36 ? `${pt}pt` : null;
}
const logoSize = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 40 && value <= 250
    ? Math.round(value)
    : fail();
const text = (value: unknown, max: number): string =>
  typeof value === "string" &&
  value.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
    ? value
    : fail();
const date = (value: unknown): string => {
  const s = text(value, 40);
  if (!/^\d{4}-\d\d-\d\dT/.test(s) || !Number.isFinite(Date.parse(s))) fail();
  return s;
};
export const safeLink = (value: string): boolean => {
  try {
    return (
      value.length <= 2048 &&
      !/[\s\u0000-\u001f]/.test(value) &&
      ["https:", "http:", "mailto:"].includes(new URL(value).protocol)
    );
  } catch {
    return false;
  }
};
const allowedChildren: Record<NodeKind, NodeKind[]> = {
  citation: [],
  crossReference: [],
  academicBlock: [],
  inlineFormula: [],
  doc: [
    "academicBlock",
    "paragraph",
    "heading",
    "bulletList",
    "orderedList",
    "blockquote",
    "codeBlock",
    "horizontalRule",
    "pageBreak",
  ],
  paragraph: [
    "text",
    "hardBreak",
    "inlineFormula",
    "citation",
    "crossReference",
  ],
  heading: ["text", "hardBreak", "inlineFormula", "citation", "crossReference"],
  text: [],
  bulletList: ["listItem"],
  orderedList: ["listItem"],
  listItem: [
    "paragraph",
    "academicBlock",
    "bulletList",
    "orderedList",
    "blockquote",
    "codeBlock",
  ],
  blockquote: [
    "academicBlock",
    "paragraph",
    "heading",
    "bulletList",
    "orderedList",
    "codeBlock",
  ],
  codeBlock: ["text"],
  hardBreak: [],
  horizontalRule: [],
  pageBreak: [],
};
export function validateContent(input: unknown): RichNode {
  let count = 0;
  let characters = 0;
  let academicCount = 0;
  const ids = new Set<string>();
  function parse(value: unknown, depth: number): RichNode {
    if (depth > 24)
      return fail("Hay listas o citas anidadas a demasiada profundidad.");
    if (++count > 30_000)
      return fail("El documento supera los 30 000 elementos.");
    const raw = object(value);
    keys(raw, ["type", "text", "content", "attrs", "marks"]);
    if (
      typeof raw.type !== "string" ||
      !Object.hasOwn(allowedChildren, raw.type)
    )
      return fail(`Contiene un elemento no compatible (${String(raw.type).slice(0, 40)}).`);
    const kind = raw.type as NodeKind;
    const node: RichNode = { type: kind };
    if (kind === "text") {
      if (typeof raw.text === "string" && raw.text.length > 300_000)
        return fail("Un párrafo supera los 300 000 caracteres.");
      node.text = text(raw.text, 300_000);
      characters += node.text.length;
      if (characters > 1_000_000)
        return fail("El documento supera el millón de caracteres.");
      if (!node.text || raw.content !== undefined) return fail();
    } else if (raw.text !== undefined) return fail();
    if (raw.attrs !== undefined) {
      const attrs = object(raw.attrs);
      const allowed = [
        "citation",
        "crossReference",
        "academicBlock",
        "inlineFormula",
        "paragraph",
        "heading",
        "blockquote",
        "codeBlock",
        "bulletList",
        "orderedList",
        "listItem",
        "horizontalRule",
        "pageBreak",
      ].includes(kind)
        ? ["id"]
        : [];
      if (kind === "paragraph" || kind === "heading") allowed.push("textAlign");
      if (kind === "academicBlock" || kind === "inlineFormula")
        allowed.push("data");
      if (kind === "citation") allowed.push("referenceId", "locator");
      if (kind === "crossReference") allowed.push("targetId");
      if (kind === "heading") allowed.push("level");
      if (kind === "orderedList") allowed.push("start", "type");
      if (kind === "codeBlock") allowed.push("language");
      keys(attrs, allowed);
      node.attrs = {};
      for (const field of ["referenceId", "targetId"] as const) {
        if (attrs[field] !== undefined) {
          if (!validId(attrs[field])) return fail();
          node.attrs[field] = attrs[field];
        }
      }
      if (attrs.locator !== undefined)
        node.attrs.locator = text(attrs.locator, 80);
      if (attrs.data !== undefined) {
        if (++academicCount > 100)
          return fail(
            "Hay más de 100 fórmulas, tablas, imágenes y gráficas en el documento.",
          );
        try {
          node.attrs.data = validateAcademic(attrs.data);
        } catch (e) {
          const kind = (attrs.data as { kind?: unknown } | null)?.kind;
          const name =
            kind === "formula"
              ? "Una fórmula"
              : kind === "table"
                ? "Una tabla"
                : kind === "image"
                  ? "Una imagen"
                  : kind === "chart"
                    ? "Una gráfica"
                    : "Un elemento";
          return fail(
            `${name} no es válida: ${e instanceof Error ? e.message : "datos no permitidos."}`,
          );
        }
        if (
          (kind === "inlineFormula" &&
            (node.attrs.data.kind !== "formula" || node.attrs.data.display)) ||
          (kind === "academicBlock" &&
            node.attrs.data.kind === "formula" &&
            !node.attrs.data.display)
        )
          return fail();
      }
      if (attrs.id !== undefined) {
        if (attrs.id === null) node.attrs.id = null;
        else {
          const id = text(attrs.id, 80);
          if (!/^[a-zA-Z0-9_-]+$/.test(id)) return fail();
          if (ids.has(id))
            return fail("Hay dos bloques con el mismo identificador interno.");
          ids.add(id);
          node.attrs.id = id;
        }
      }
      if (attrs.textAlign !== undefined) {
        if (
          attrs.textAlign !== null &&
          !["left", "center", "right", "justify"].includes(
            String(attrs.textAlign),
          )
        )
          return fail();
        node.attrs.textAlign = attrs.textAlign as Alignment | null;
      }
      if (attrs.level !== undefined) {
        if (
          ![1, 2, 3].includes(Number(attrs.level)) ||
          typeof attrs.level !== "number"
        )
          return fail();
        node.attrs.level = attrs.level;
      }
      if (attrs.start !== undefined) {
        if (
          !Number.isInteger(attrs.start) ||
          Number(attrs.start) < 1 ||
          Number(attrs.start) > 10000
        )
          return fail();
        node.attrs.start = Number(attrs.start);
      }
      if (attrs.type !== undefined) {
        if (
          attrs.type !== null &&
          !["1", "a", "A", "i", "I"].includes(String(attrs.type))
        )
          return fail();
        node.attrs.type = attrs.type as string | null;
      }
      if (attrs.language !== undefined)
        node.attrs.language =
          attrs.language === null ? null : text(attrs.language, 40);
    }
    if (
      ["academicBlock", "inlineFormula"].includes(kind) &&
      (!node.attrs?.data ||
        raw.content !== undefined ||
        (kind === "academicBlock" && raw.marks !== undefined))
    )
      return fail();
    if (
      (kind === "citation" && !node.attrs?.referenceId) ||
      (kind === "crossReference" && !node.attrs?.targetId)
    )
      return fail();
    if (
      ["citation", "crossReference"].includes(kind) &&
      raw.content !== undefined
    )
      return fail();
    if (kind === "heading" && !node.attrs?.level) return fail();
    // Un salto de línea dentro de texto con formato hereda sus marcas; no
    // significan nada en un salto, así que se descartan.
    const rawMarks =
      kind === "hardBreak" && Array.isArray(raw.marks) ? undefined : raw.marks;
    if (rawMarks !== undefined) {
      if (
        !["text", "inlineFormula", "citation", "crossReference"].includes(
          kind,
        ) ||
        !Array.isArray(rawMarks) ||
        rawMarks.length > 8
      )
        return fail();
      const seen = new Set<string>();
      node.marks = rawMarks.map((mark) => {
        const m = object(mark);
        keys(m, ["type", "attrs"]);
        if (
          ![
            "bold",
            "italic",
            "underline",
            "strike",
            "code",
            "link",
            "textStyle",
          ].includes(String(m.type)) ||
          seen.has(String(m.type))
        )
          return fail();
        seen.add(String(m.type));
        if (m.type === "link") {
          const a = object(m.attrs);
          keys(a, ["href", "target", "rel", "class", "title"]);
          const href = text(a.href, 2048);
          if (!safeLink(href))
            return fail(
              "Hay un enlace que no empieza por https://, http:// o mailto:.",
            );
          return {
            type: "link" as const,
            attrs: {
              href,
              ...(a.title !== undefined
                ? { title: a.title === null ? null : text(a.title, 2048) }
                : {}),
              target: "_blank",
              rel: "noopener noreferrer",
              class: null,
            },
          };
        }
        if (m.type === "textStyle") {
          const a = object(m.attrs);
          keys(a, ["color", "backgroundColor", "fontSize"]);
          // Los valores ajenos (por ejemplo, de un pegado) se descartan.
          return {
            type: "textStyle" as const,
            attrs: {
              color: cssColor(a.color),
              backgroundColor: cssColor(a.backgroundColor),
              fontSize: cssFontSize(a.fontSize),
            },
          };
        }
        if (m.attrs !== undefined && Object.keys(object(m.attrs)).length)
          return fail();
        return {
          type: m.type as "bold" | "italic" | "underline" | "strike" | "code",
        };
      });
      node.marks = node.marks.filter(
        (m) =>
          m.type !== "textStyle" ||
          Object.values(m.attrs ?? {}).some((v) => v !== null),
      );
      if (!node.marks.length) delete node.marks;
    }
    if (raw.content !== undefined) {
      if (!Array.isArray(raw.content) || raw.content.length > 20_000)
        return fail();
      node.content = raw.content.map((child) => parse(child, depth + 1));
      if (
        node.content.some(
          (child) => !allowedChildren[kind].includes(child.type),
        )
      )
        return fail();
    }
    if (
      ["doc", "bulletList", "orderedList", "listItem", "blockquote"].includes(
        kind,
      ) &&
      !node.content?.length
    )
      return fail();
    if (kind === "listItem" && node.content?.[0]?.type !== "paragraph")
      return fail();
    return node;
  }
  const root = parse(input, 0);
  if (root.type !== "doc") return fail();
  return root;
}
export function validateProject(value: unknown): Project {
  const p = object(value);
  keys(p, [
    "schemaVersion",
    "id",
    "revision",
    "title",
    "createdAt",
    "updatedAt",
    "deletedAt",
    "cover",
    "content",
    ...(p.schemaVersion === 6 ? ["scholarly"] : []),
    ...([3, 4, 5, 6].includes(Number(p.schemaVersion))
      ? ["institutionId", "presentation"]
      : []),
  ]);
  if (
    ![2, 3, 4, 5, 6].includes(Number(p.schemaVersion)) ||
    typeof p.schemaVersion !== "number" ||
    !Number.isSafeInteger(p.revision) ||
    Number(p.revision) < 0
  )
    return fail();
  const id = text(p.id, 80);
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) return fail();
  const cover = object(p.cover);
  keys(cover, [
    "institution",
    "school",
    "author",
    "tutor",
    "subtitle",
    "date",
    ...([3, 4, 5, 6].includes(Number(p.schemaVersion))
      ? [
          "degree",
          "subject",
          "studentId",
          "group",
          "academicYear",
          "logo",
          "logoSize",
        ]
      : []),
  ]);
  let presentation: Presentation = { ...DEFAULT_PRESENTATION };
  let institutionId: InstitutionId = "custom";
  if ([3, 4, 5, 6].includes(Number(p.schemaVersion))) {
    if (!isInstitutionId(p.institutionId)) return fail();
    institutionId = p.institutionId;
    const style = object(p.presentation);
    keys(style, [
      "templateId",
      "coverId",
      ...([4, 5, 6].includes(Number(p.schemaVersion)) ? ["style"] : []),
    ]);
    if (!isTemplateId(style.templateId) || !isCoverId(style.coverId))
      return fail();
    presentation = { templateId: style.templateId, coverId: style.coverId };
    if (style.style !== undefined) {
      try {
        presentation.style = validateStyle(style.style);
      } catch {
        return fail();
      }
    }
    if (cover.logo !== null && !isLocalLogo(cover.logo)) return fail();
  }
  const title = text(p.title, 180);
  if (!title.trim()) return fail();
  let scholarly = defaultScholarly();
  if (p.schemaVersion === 6) {
    try {
      scholarly = validateScholarly(p.scholarly);
    } catch (error) {
      throw new ValidationError(
        error instanceof Error
          ? error.message
          : "La bibliografía no es compatible.",
      );
    }
  }
  const result: Project = {
    schemaVersion: 6,
    scholarly,
    institutionId,
    presentation,
    id,
    revision: Number(p.revision),
    title,
    createdAt: date(p.createdAt),
    updatedAt: date(p.updatedAt),
    deletedAt: p.deletedAt === null ? null : date(p.deletedAt),
    cover: {
      institution: text(cover.institution, 180),
      school: text(cover.school, 180),
      author: text(cover.author, MAX_AUTHOR_LENGTH),
      tutor: text(cover.tutor, 180),
      subtitle: text(cover.subtitle, 240),
      date: text(cover.date, 80),
      degree: p.schemaVersion === 2 ? "" : text(cover.degree, 180),
      subject: p.schemaVersion === 2 ? "" : text(cover.subject, 180),
      studentId: p.schemaVersion === 2 ? "" : text(cover.studentId, 80),
      group: p.schemaVersion === 2 ? "" : text(cover.group, 80),
      academicYear: p.schemaVersion === 2 ? "" : text(cover.academicYear, 80),
      logo: p.schemaVersion === 2 ? null : (cover.logo as LocalLogo | null),
      ...(cover.logoSize !== undefined ? { logoSize: logoSize(cover.logoSize) } : {}),
    },
    content: validateContent(p.content),
  };
  if (
    new TextEncoder().encode(JSON.stringify(result)).length >
    MAX_PROJECT_BYTES - 128
  )
    throw new ValidationError(
      "El documento supera el límite de 8 MB. Reduce su tamaño antes de guardarlo.",
    );
  return result;
}
export function createProject(
  title: string,
  author = "",
  institution = "",
): Project {
  const now = new Date().toISOString();
  const project = validateProject({
    schemaVersion: 2,
    id: crypto.randomUUID(),
    revision: 0,
    title: title.trim(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    cover: {
      institution,
      school: "",
      author: coverAuthors(author).join("\n"),
      tutor: "",
      subtitle: "",
      date: new Date().toLocaleDateString("es-ES", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    },
    content: {
      type: "doc",
      content: [{ type: "paragraph", attrs: { id: crypto.randomUUID() } }],
    },
  });
  return {
    ...project,
    scholarly: { ...project.scholarly, numberObjects: true },
  };
}
export function plainText(node: RichNode): string {
  if (node.attrs?.data) {
    const d = node.attrs.data;
    return d.kind === "formula"
      ? d.latex
      : d.kind === "table"
        ? [d.title, ...d.cells.map((r) => r.join(" ")), d.caption].join("\n")
        : d.kind === "image"
          ? [d.alt, d.caption].join(" ")
          : [d.title, d.caption].join(" ");
  }
  return (
    node.text ??
    node.content
      ?.map(plainText)
      .join(
        ["doc", "blockquote", "listItem", "bulletList", "orderedList"].includes(
          node.type,
        )
          ? "\n"
          : "",
      ) ??
    ""
  );
}
