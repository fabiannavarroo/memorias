import { MAX_PROJECT_BYTES, type RichNode } from "../domain/project.js";
import {
  validId,
  validateEntry,
  type BibliographicEntry,
  type ReferenceContext,
  referenceText,
} from "../scholarly/model.js";
export const CLIPBOARD_MIME = "application/x-memorias-fragment+json";
export interface ClipboardPayload {
  format: "memorias-fragment";
  version: 1;
  projectId: string;
  operation: "copy" | "cut";
  slice: { content?: unknown[]; openStart?: number; openEnd?: number };
  references: BibliographicEntry[];
}
function visit(
  value: unknown,
  run: (n: Record<string, unknown>) => void,
  depth = 0,
  counter = { value: 0 },
) {
  if (
    depth > 24 ||
    ++counter.value > 30000 ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  )
    throw Error("El fragmento no es compatible.");
  const n = value as Record<string, unknown>;
  if (typeof n.type !== "string")
    throw Error("Nodo de portapapeles no compatible.");
  run(n);
  if (n.content !== undefined) {
    if (!Array.isArray(n.content)) throw Error("Contenido no compatible.");
    for (const child of n.content) visit(child, run, depth + 1, counter);
  }
}
export function clipboardPayload(
  slice: ClipboardPayload["slice"],
  projectId: string,
  operation: "copy" | "cut",
  context: ReferenceContext,
): string {
  const ids = new Set<string>();
  for (const node of slice.content ?? [])
    visit(node, (n) => {
      if (n.type === "citation") {
        const id = (n.attrs as Record<string, unknown> | undefined)
          ?.referenceId;
        if (typeof id === "string") ids.add(id);
      }
    });
  const source = JSON.stringify({
    format: "memorias-fragment",
    version: 1,
    projectId,
    operation,
    slice,
    references: context.settings.references.filter((r) => ids.has(r.id)),
  } satisfies ClipboardPayload);
  if (new TextEncoder().encode(source).length > MAX_PROJECT_BYTES)
    throw Error("El fragmento supera 8 MB. Cópialo por partes.");
  return source;
}
export function prepareClipboard(
  source: string,
  projectId: string,
  references: BibliographicEntry[],
  occupied: Set<string>,
) {
  if (new TextEncoder().encode(source).length > MAX_PROJECT_BYTES)
    throw Error("El fragmento supera 8 MB. Pégalo por partes.");
  const raw = JSON.parse(source) as ClipboardPayload;
  if (
    !raw ||
    typeof raw !== "object" ||
    Object.keys(raw).some(
      (k) =>
        ![
          "format",
          "version",
          "projectId",
          "operation",
          "slice",
          "references",
        ].includes(k),
    ) ||
    raw.format !== "memorias-fragment" ||
    raw.version !== 1 ||
    !validId(raw.projectId) ||
    !["copy", "cut"].includes(raw.operation) ||
    !raw.slice ||
    typeof raw.slice !== "object" ||
    Array.isArray(raw.slice) ||
    Object.keys(raw.slice).some(
      (k) => !["content", "openStart", "openEnd"].includes(k),
    ) ||
    !Array.isArray(raw.slice.content) ||
    !raw.slice.content.length ||
    ![raw.slice.openStart ?? 0, raw.slice.openEnd ?? 0].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 24,
    ) ||
    !Array.isArray(raw.references) ||
    raw.references.length > 200
  )
    throw Error("Este fragmento no es compatible con Memorias.");
  const merged = [...references],
    refMap = new Map<string, string>(),
    seenRefs = new Set<string>();
  const signature = (entry: BibliographicEntry) => {
    const { id: _, ...fields } = entry;
    return JSON.stringify(fields);
  };
  for (const value of raw.references) {
    const entry = validateEntry(value);
    if (seenRefs.has(entry.id))
      throw Error("Referencias duplicadas en el portapapeles.");
    seenRefs.add(entry.id);
    const sameId = merged.find((r) => r.id === entry.id),
      sameFields = merged.find((r) => signature(r) === signature(entry));
    if (
      sameId &&
      (raw.projectId === projectId || signature(sameId) === signature(entry))
    ) {
      refMap.set(entry.id, sameId.id);
      continue;
    }
    if (sameFields) {
      refMap.set(entry.id, sameFields.id);
      continue;
    }
    const next = { ...entry, id: sameId ? crypto.randomUUID() : entry.id };
    merged.push(next);
    refMap.set(entry.id, next.id);
  }
  if (merged.length > 200)
    throw Error(
      "El pegado superaría las 200 referencias. No se ha modificado el documento.",
    );
  const idMap = new Map<string, string>(),
    newIds = new Set<string>();
  for (const node of raw.slice.content)
    visit(node, (n) => {
      const attrs = n.attrs as Record<string, unknown> | undefined;
      const id = attrs?.id;
      if (typeof id === "string") {
        if (!validId(id) || idMap.has(id))
          throw Error("Identificadores de bloque no compatibles.");
        const next =
          raw.operation === "cut" && !occupied.has(id)
            ? id
            : crypto.randomUUID();
        idMap.set(id, next);
        newIds.add(next);
      }
    });
  for (const node of raw.slice.content)
    visit(node, (n) => {
      const attrs = n.attrs as Record<string, unknown> | undefined;
      if (!attrs) return;
      const id = attrs.id;
      if (typeof id === "string") attrs.id = idMap.get(id)!;
      if (n.type === "citation" && typeof attrs.referenceId === "string") {
        const mapped = refMap.get(attrs.referenceId);
        if (mapped) attrs.referenceId = mapped;
        else if (raw.projectId !== projectId)
          attrs.referenceId = `missing-${crypto.randomUUID()}`;
      }
      if (n.type === "crossReference" && typeof attrs.targetId === "string") {
        const mapped = idMap.get(attrs.targetId);
        if (mapped) attrs.targetId = mapped;
        else if (raw.projectId !== projectId)
          attrs.targetId = `missing-${crypto.randomUUID()}`;
      }
    });
  return { slice: raw.slice, references: merged, newIds };
}
export function clipboardPlain(
  nodes: RichNode[],
  context: ReferenceContext,
): string {
  const text = (n: RichNode): string => {
    if (n.type === "citation" || n.type === "crossReference")
      return referenceText(n, context);
    if (n.text !== undefined) return n.text;
    const d = n.attrs?.data;
    if (d)
      return d.kind === "formula"
        ? d.latex
        : d.kind === "table"
          ? d.cells.map((r) => r.join("\t")).join("\n")
          : d.kind === "image"
            ? [d.alt, d.caption].filter(Boolean).join(" ")
            : [d.title, d.caption].filter(Boolean).join(" ");
    return (
      n.content
        ?.map(text)
        .join(
          [
            "doc",
            "blockquote",
            "listItem",
            "bulletList",
            "orderedList",
          ].includes(n.type)
            ? "\n"
            : "",
        ) ?? ""
    );
  };
  return nodes.map(text).join("\n");
}
