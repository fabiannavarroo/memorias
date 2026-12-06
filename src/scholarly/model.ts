import type { RichNode } from "../domain/project.js";
export interface BibliographicEntry {
  id: string;
  author: string;
  title: string;
  year: string;
  publication: string;
  url: string;
  doi: string;
}
export interface ScholarlySettings {
  references: BibliographicEntry[];
  bibliography: boolean;
  toc: boolean;
  tocDepth: 1 | 2 | 3;
  sectionNumbers: boolean;
  numberObjects: boolean;
  pageLimit: number | null;
}
export const defaultScholarly = (): ScholarlySettings => ({
  references: [],
  bibliography: true,
  toc: false,
  tocDepth: 3,
  sectionNumbers: false,
  numberObjects: false,
  pageLimit: null,
});
const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw Error("Configuración bibliográfica no compatible.");
  return v as Record<string, unknown>;
};
const keys = (v: Record<string, unknown>, allowed: string[]) => {
  if (Object.keys(v).some((k) => !allowed.includes(k)))
    throw Error("Datos bibliográficos no permitidos.");
};
const text = (v: unknown, max: number): string => {
  if (typeof v !== "string" || v.length > max || /[\u0000-\u001f]/.test(v))
    throw Error("Texto bibliográfico no compatible o demasiado largo.");
  return v;
};
export const validId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(v);
export function validateEntry(input: unknown): BibliographicEntry {
  const v = obj(input);
  keys(v, ["id", "author", "title", "year", "publication", "url", "doi"]);
  if (!validId(v.id)) throw Error("Identificador bibliográfico no compatible.");
  const entry = {
    id: v.id,
    author: text(v.author, 200),
    title: text(v.title, 400),
    year: text(v.year, 40),
    publication: text(v.publication, 240),
    url: text(v.url, 2048),
    doi: text(v.doi, 200),
  };
  if (!entry.title.trim()) throw Error("Escribe el título de la referencia.");
  if (entry.url) {
    try {
      const u = new URL(entry.url);
      if (
        !["http:", "https:"].includes(u.protocol) ||
        /[\s<>"']/.test(entry.url)
      )
        throw Error();
    } catch {
      throw Error("La URL debe empezar por http:// o https:// y ser válida.");
    }
  }
  if (entry.doi && !/^10\.\d{4,9}\/[^\s<>"']{1,180}$/.test(entry.doi))
    throw Error("Escribe el DOI sin URL, por ejemplo 10.1234/ejemplo.");
  return entry;
}
export function validateScholarly(input: unknown): ScholarlySettings {
  const v = obj(input);
  keys(v, [
    "references",
    "bibliography",
    "toc",
    "tocDepth",
    "sectionNumbers",
    "numberObjects",
    "pageLimit",
  ]);
  if (!Array.isArray(v.references) || v.references.length > 200)
    throw Error("Puedes guardar hasta 200 referencias por documento.");
  const references = v.references.map(validateEntry),
    ids = new Set(references.map((r) => r.id));
  if (ids.size !== references.length)
    throw Error("Hay referencias con el mismo identificador.");
  for (const k of ["bibliography", "toc", "sectionNumbers", "numberObjects"])
    if (typeof v[k] !== "boolean")
      throw Error("Opción bibliográfica no compatible.");
  if (typeof v.tocDepth !== "number" || ![1, 2, 3].includes(v.tocDepth))
    throw Error("Profundidad de índice no compatible.");
  if (
    v.pageLimit !== null &&
    (typeof v.pageLimit !== "number" ||
      !Number.isInteger(v.pageLimit) ||
      v.pageLimit < 1 ||
      v.pageLimit > 500)
  )
    throw Error("El límite orientativo debe estar entre 1 y 500 páginas.");
  return {
    references,
    bibliography: v.bibliography as boolean,
    toc: v.toc as boolean,
    tocDepth: v.tocDepth as 1 | 2 | 3,
    sectionNumbers: v.sectionNumbers as boolean,
    numberObjects: v.numberObjects as boolean,
    pageLimit: v.pageLimit as number | null,
  };
}
export interface ReferenceTarget {
  id: string;
  anchor: string;
  kind: "heading" | "table" | "figure";
  label: string;
  title: string;
  level: number;
  prefix: string;
}
export interface ReferenceContext {
  settings: ScholarlySettings;
  targets: ReferenceTarget[];
  byId: Map<string, ReferenceTarget>;
  citations: Map<string, number>;
  headings: Map<string, string>;
  problems: string[];
  uses: Map<string, number>;
}
export const blockAnchor = (id: string) => `mem-block-${id}`;
export const bibliographyAnchor = "mem-system-bibliography";
export function referenceContext(
  content: RichNode,
  settings: ScholarlySettings,
): ReferenceContext {
  const targets: ReferenceTarget[] = [],
    headings = new Map<string, string>(),
    citations = new Map(settings.references.map((r, i) => [r.id, i + 1])),
    problems: string[] = [],
    uses = new Map<string, number>();
  const counters = [0, 0, 0];
  let table = 0,
    figure = 0;
  function nodeText(n: RichNode): string {
    return n.text ?? n.content?.map(nodeText).join("") ?? "";
  }
  function visit(n: RichNode, path: number[]) {
    const id = n.attrs?.id ?? `path-${path.join("-")}`;
    if (n.type === "heading") {
      const level = n.attrs?.level ?? 1;
      for (let i = 0; i < level - 1; i++)
        if (counters[i] === 0) counters[i] = 1;
      counters[level - 1] = (counters[level - 1] ?? 0) + 1;
      for (let i = level; i < 3; i++) counters[i] = 0;
      const prefix = settings.sectionNumbers
        ? counters.slice(0, level).join(".")
        : "";
      headings.set(id, prefix);
      const title = nodeText(n) || "Apartado sin título";
      targets.push({
        id,
        anchor: blockAnchor(id),
        kind: "heading",
        title,
        level,
        prefix,
        label: prefix ? `apartado ${prefix}` : `«${title}»`,
      });
    }
    const data = n.attrs?.data;
    if (
      n.type === "academicBlock" &&
      data &&
      (data.kind === "table" || data.kind === "image" || data.kind === "chart")
    ) {
      // Los elementos marcados «sin número» no consumen número de la secuencia.
      const kind = data.kind === "table" ? "table" : "figure",
        numbered = settings.numberObjects && !data.unnumbered,
        number = !numbered ? 0 : kind === "table" ? ++table : ++figure,
        name = kind === "table" ? "Tabla" : "Figura";
      const title =
        data.kind === "table"
          ? data.title
          : data.kind === "image"
            ? data.caption || data.alt
            : data.caption || data.title;
      const prefix = numbered ? `${name} ${number}.` : "";
      targets.push({
        id,
        anchor: blockAnchor(id),
        kind,
        title,
        level: 0,
        prefix,
        label: numbered
          ? `${name} ${number}`
          : `${name.toLowerCase()} «${title || "sin título"}»`,
      });
    }
    if (n.type === "citation") {
      const ref = n.attrs?.referenceId ?? "";
      uses.set(ref, (uses.get(ref) ?? 0) + 1);
      if (!citations.has(ref))
        problems.push(
          "Hay una cita sin referencia bibliográfica. Edítala o elimínala antes de exportar.",
        );
    }
    n.content?.forEach((child, i) => visit(child, [...path, i]));
  }
  visit(content, []);
  const byId = new Map(targets.map((t) => [t.id, t]));
  function check(n: RichNode) {
    if (n.type === "crossReference" && !byId.has(n.attrs?.targetId ?? ""))
      problems.push(
        "Hay una referencia cruzada cuyo destino se ha eliminado. Edítala o elimínala antes de exportar.",
      );
    n.content?.forEach(check);
  }
  check(content);
  return {
    settings,
    targets,
    byId,
    citations,
    headings,
    problems: [...new Set(problems)],
    uses,
  };
}
export function referenceText(
  node: RichNode,
  context: ReferenceContext,
): string {
  if (node.type === "citation") {
    const number = context.citations.get(node.attrs?.referenceId ?? "");
    return number
      ? `[${number}${node.attrs?.locator ? `, ${node.attrs.locator}` : ""}]`
      : "[Cita sin referencia]";
  }
  return (
    context.byId.get(node.attrs?.targetId ?? "")?.label ?? "[Destino eliminado]"
  );
}
