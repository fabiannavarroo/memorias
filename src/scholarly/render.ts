import {
  bibliographyAnchor,
  blockAnchor,
  referenceText,
  type ReferenceContext,
} from "./model.js";
import type { RichNode } from "../domain/project.js";
export const escapeScholarly = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const entryAnchor = (id: string) => `mem-bib-${id}`;
export function renderReference(
  node: RichNode,
  context: ReferenceContext,
): string {
  const e = escapeScholarly,
    label = e(referenceText(node, context));
  const target =
    node.type === "citation"
      ? context.settings.bibliography &&
        context.citations.has(node.attrs?.referenceId ?? "")
        ? entryAnchor(node.attrs!.referenceId!)
        : null
      : context.byId.get(node.attrs?.targetId ?? "")?.anchor;
  return target
    ? `<a class="document-reference" href="#${target}">${label}</a>`
    : `<span class="reference-unresolved">${label}</span>`;
}
export function renderBibliography(context: ReferenceContext): string {
  if (!context.settings.bibliography || !context.settings.references.length)
    return "";
  const e = escapeScholarly;
  return `<section class="document-bibliography"><h1 id="${bibliographyAnchor}">Bibliografía</h1><ol>${context.settings.references
    .map((r, i) => {
      const parts = [r.author, r.title, r.year, r.publication]
        .filter(Boolean)
        .map(e)
        .join(". ");
      const doi = r.doi
        ? `https://doi.org/${r.doi.split("/").map(encodeURIComponent).join("/")}`
        : "";
      return `<li id="${entryAnchor(r.id)}"><span class="bibliography-number">[${i + 1}]</span><div>${parts}${r.url ? `. <a href="${e(r.url)}">${e(r.url)}</a>` : ""}${doi ? `. DOI: <a href="${e(doi)}">${e(r.doi)}</a>` : ""}</div></li>`;
    })
    .join("")}</ol></section>`;
}
export function tocEntries(
  context: ReferenceContext,
): { anchor: string; title: string; level: number }[] {
  return [
    ...context.targets
      .filter(
        (t) => t.kind === "heading" && t.level <= context.settings.tocDepth,
      )
      .map((t) => ({
        anchor: t.anchor,
        title: [t.prefix, t.title].filter(Boolean).join(" "),
        level: t.level,
      })),
    ...(context.settings.bibliography && context.settings.references.length
      ? [{ anchor: bibliographyAnchor, title: "Bibliografía", level: 1 }]
      : []),
  ];
}
export function renderToc(context: ReferenceContext): string {
  if (!context.settings.toc) return "";
  const entries = tocEntries(context),
    e = escapeScholarly;
  return `<nav class="document-toc" aria-label="Índice de contenidos"><h1>Índice de contenidos</h1>${entries.length ? `<ol>${entries.map((entry) => `<li class="toc-level-${entry.level}"><a href="#${entry.anchor}">${e(entry.title)}</a><span class="toc-page" data-anchor="${entry.anchor}">—</span></li>`).join("")}</ol>` : "<p>Añade títulos al documento para generar el índice.</p>"}</nav>`;
}
export { blockAnchor };
