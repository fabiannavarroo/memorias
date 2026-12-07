import { blockAnchor, renderReference } from "../scholarly/render.js";
import type { ReferenceContext } from "../scholarly/model.js";
import { academicHtml } from "../academic/render.js";
import {
  clearBefore,
  figureLayout,
  type AcademicData,
} from "../academic/data.js";
/** Figura con texto al lado: el contenedor flota con el ancho de la figura. */
function wrapAttrs(data: AcademicData): string {
  if (data.kind !== "image" && data.kind !== "chart") return "";
  const layout = figureLayout(data);
  return layout.float
    ? ` data-wrap="${layout.float}" style="width:${layout.width}%"`
    : "";
}
import type { RichNode } from "../domain/project.js";
// Kept independent from Tiptap and the DOM: only validated nodes reach this renderer.
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );
function marked(value: string, node: RichNode): string {
  for (const mark of node.marks ?? []) {
    if (mark.type === "textStyle") {
      // Valores ya normalizados por el validador: #rrggbb y puntos enteros.
      const a = mark.attrs ?? {};
      const css = [
        a.color ? `color:${a.color}` : "",
        a.backgroundColor ? `background-color:${a.backgroundColor}` : "",
        a.fontSize ? `font-size:${a.fontSize}` : "",
      ].filter(Boolean);
      if (css.length) value = `<span style="${escape(css.join(";"))}">${value}</span>`;
    } else if (mark.type === "link")
      value = `<a href="${escape(mark.attrs!.href!)}"${mark.attrs!.title ? ` title="${escape(mark.attrs!.title)}"` : ""} rel="noopener noreferrer">${value}</a>`;
    else {
      const tag = {
        bold: "strong",
        italic: "em",
        underline: "u",
        strike: "s",
        code: "code",
      }[mark.type];
      value = `<${tag}>${value}</${tag}>`;
    }
  }
  return value;
}
export function renderRichText(
  node: RichNode,
  context?: ReferenceContext,
  path: number[] = [],
): string {
  // El documento pinta sus bloques él mismo (con los despejes de figuras).
  const body =
    node.type === "doc"
      ? ""
      : (node.content
          ?.map((child, i) => renderRichText(child, context, [...path, i]))
          .join("") ?? "");
  const key = node.attrs?.id ?? `path-${path.join("-")}`;
  const id =
    context || node.attrs?.id
      ? ` id="${escape(context ? blockAnchor(key) : key)}"`
      : "";
  const align = node.attrs?.textAlign
    ? ` style="text-align:${node.attrs.textAlign}"`
    : "";
  switch (node.type) {
    case "citation":
    case "crossReference":
      return context
        ? marked(renderReference(node, context), node)
        : "[Referencia]";
    case "academicBlock":
      return `<div${id} class="academic-object" data-kind="${node.attrs!.data!.kind}"${wrapAttrs(node.attrs!.data!)}>${academicHtml(node.attrs!.data!, context?.byId.get(key)?.prefix ?? "")}</div>`;
    case "inlineFormula":
      return marked(
        `<span${id} class="academic-inline">${academicHtml(node.attrs!.data!)}</span>`,
        node,
      );
    case "doc": {
      // Tras una fila de figuras que no deja sitio, el texto sigue debajo.
      const clear = clearBefore(node.content ?? []);
      return (
        node.content
          ?.map(
            (child, i) =>
              (clear.has(i) ? '<div class="float-clear"></div>' : "") +
              renderRichText(child, context, [...path, i]),
          )
          .join("") ?? ""
      );
    }
    case "text": {
      return marked(escape(node.text ?? ""), node);
    }
    case "paragraph":
      return `<p${id}${align}>${body || "<br>"}</p>`;
    case "heading":
      return `<h${node.attrs!.level}${id}${align}>${context?.headings.get(key) ? `<span class="section-number">${context.headings.get(key)} </span>` : ""}${body}</h${node.attrs!.level}>`;
    case "bulletList":
      return `<ul${id}>${body}</ul>`;
    case "orderedList":
      return `<ol${id} start="${node.attrs?.start ?? 1}"${node.attrs?.type ? ` type="${escape(node.attrs.type)}"` : ""}>${body}</ol>`;
    case "listItem":
      return `<li${id}>${body}</li>`;
    case "blockquote":
      return `<blockquote${id}>${body}</blockquote>`;
    case "codeBlock":
      return `<pre${id}><code>${body}</code></pre>`;
    case "hardBreak":
      return "<br>";
    case "horizontalRule":
      return "<hr>";
    case "pageBreak":
      return '<div class="page-break"></div>';
  }
}
