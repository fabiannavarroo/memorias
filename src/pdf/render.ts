import { referenceContext } from "../scholarly/model.js";
import { renderToc, renderBibliography } from "../scholarly/render.js";
import { isTemplateId } from "../templates/catalog.js";
import { resolveStyle, styleVariables } from "../templates/style.js";
import { renderCover } from "./cover.js";
import { renderRichText } from "./rich-text.js";
import katex from "katex";
import * as echarts from "echarts";
import type { AcademicDocument, DocumentBlock } from "../domain/document.js";

export const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ] ?? char,
  );

function blockHtml(block: DocumentBlock, doc: AcademicDocument): string {
  const id = escapeHtml(block.id);
  switch (block.type) {
    case "richText":
      return renderRichText(
        block.content,
        doc.scholarly
          ? referenceContext(block.content, doc.scholarly)
          : undefined,
      );
    case "heading":
      return `<h${block.level} id="${id}">${escapeHtml(block.text)}</h${block.level}>`;
    case "paragraph":
      return `<p id="${id}">${escapeHtml(block.text)}</p>`;
    case "equation":
      return `<div id="${id}" class="equation">${katex.renderToString(block.latex, { displayMode: true, throwOnError: true, trust: false, maxExpand: 1000 })}</div>`;
    case "pageBreak":
      return '<div class="page-break"></div>';
    case "code":
      return `<pre id="${id}"><code>${escapeHtml(block.text)}</code></pre>`;
    case "table":
      return `<table id="${id}" class="${block.wide ? "wide" : ""}"><caption>${escapeHtml(block.caption)}</caption><thead><tr>${block.headers.map((v) => `<th scope="col">${escapeHtml(v)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((row) => `<tr>${row.map((v) => `<td>${escapeHtml(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    case "figure": {
      const resource = doc.resources.find((r) => r.id === block.resourceId);
      if (
        !resource ||
        !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
          resource.dataUrl,
        )
      )
        throw new Error("Recurso de imagen local inválido");
      return `<figure id="${id}"><img src="${resource.dataUrl}" alt="${escapeHtml(resource.alt)}"/><figcaption>${escapeHtml(block.caption)}</figcaption></figure>`;
    }
    case "chart": {
      const chart = echarts.init(null, null, {
        renderer: "svg",
        ssr: true,
        width: 600,
        height: 245,
      });
      try {
        chart.setOption({
          animation: false,
          textStyle: { fontFamily: "Libertinus Serif" },
          grid: { left: 65, right: 20, bottom: 45, top: 25 },
          xAxis: {
            type: "category",
            data: block.labels,
            name: block.xLabel,
            nameLocation: "middle",
            nameGap: 28,
          },
          yAxis: { type: "value", name: block.yLabel },
          series: [
            {
              type: "line",
              data: block.values,
              connectNulls: false,
              symbolSize: 7,
              lineStyle: { color: doc.presentation.accent },
              itemStyle: { color: doc.presentation.accent },
            },
          ],
        });
        return `<figure id="${id}">${chart.renderToSVGString()}<figcaption>${escapeHtml(block.caption)}</figcaption></figure>`;
      } finally {
        chart.dispose();
      }
    }
  }
}
export function renderDocument(
  doc: AcademicDocument,
  css: string,
  fontCss: string,
  katexCss: string,
): string {
  if (!/^#[0-9a-f]{6}$/i.test(doc.presentation.accent))
    throw new Error("Color inválido");
  if (
    !Number.isFinite(doc.presentation.bodySizePt) ||
    doc.presentation.bodySizePt < 8 ||
    doc.presentation.bodySizePt > 24 ||
    doc.presentation.marginsMm.some(
      (n) => !Number.isFinite(n) || n < 10 || n > 45,
    )
  )
    throw new Error("Medidas de página inválidas");
  const [top, right, bottom, left] = doc.presentation.marginsMm;
  const cssString = (value: string) =>
    JSON.stringify(value.replace(/[\r\n]/g, " ")).replaceAll("<", "\\3c ");
  const templateId = isTemplateId(doc.presentation.templateId)
    ? doc.presentation.templateId
    : "academica-clasica";
  const presentation = {
    templateId,
    coverId: doc.presentation.coverId ?? "clasica",
    ...(doc.presentation.style ? { style: doc.presentation.style } : {}),
  };
  const settings = resolveStyle(presentation);
  const variables = Object.entries(styleVariables(presentation))
    .map(([key, value]) => `${key}:${value}`)
    .join(";");
  const header = (text: string) => cssString(text);
  const number =
    settings.numberPosition === "none" ? "none" : '"pág. " counter(page)';
  const footerTextPosition =
    settings.numberPosition === "left" ? "right" : "left";
  const boxes = [
    "top-left",
    "top-right",
    "bottom-left",
    "bottom-center",
    "bottom-right",
  ];
  const productionStyles = doc.metadata.demonstration
    ? ""
    : `
    body.document-theme { width:var(--doc-content-width); max-width:none; margin:0; ${variables} }
    @page { size:A4 ${settings.orientation};
      ${boxes.map((box) => `@${box} { content:none; border:0; font:8pt '${settings.headingFont}'; color:${box.startsWith("top") ? settings.headerColor : settings.footerColor}; ${box.startsWith("bottom") ? "padding-top:5pt;vertical-align:top;margin-top:10pt;" : ""} }`).join("\n")}
      @top-left {content:${settings.headerEnabled ? header(settings.headerLeft ?? "Memoria académica") : "none"};}
      @top-right {content:${settings.headerEnabled ? header(settings.headerRight ?? doc.institution.name.slice(0, 42)) : "none"};}
      @bottom-${footerTextPosition} {content:${settings.footerEnabled ? header(settings.footerLeft ?? (doc.cover.authors[0] ?? "").slice(0, 42)) : "none"};}
      ${settings.numberPosition === "none" ? "" : `@bottom-${settings.numberPosition} {content:${number};}`}
      ${settings.headerEnabled ? `@top-left {border-bottom:.4pt solid ${settings.ruleColor};} @top-right {border-bottom:.4pt solid ${settings.ruleColor};}` : ""}
      ${settings.footerEnabled ? `@bottom-left {border-top:.4pt solid ${settings.ruleColor};} @bottom-right {border-top:.4pt solid ${settings.ruleColor};} @bottom-center {border-top:.4pt solid ${settings.ruleColor};}` : ""}
    }
    @page :first { counter-reset:none; counter-increment:page ${settings.numberStart - (settings.firstPageUnnumbered ? 1 : 0)};
      ${boxes.map((box) => `@${box} {content:none;border:0;}`).join("\n")}
      ${settings.firstPageUnnumbered || settings.numberPosition === "none" ? "" : `@bottom-${settings.numberPosition} {content:${number};}`}
    }
  `;
  const rich = doc.blocks.find((b) => b.type === "richText");
  const refs =
    doc.scholarly && rich?.type === "richText"
      ? referenceContext(rich.content, doc.scholarly)
      : null;
  const style = `${fontCss}\n${katexCss}\n${css}\n${productionStyles}\n:root { --accent: ${doc.presentation.accent}; --body-size: ${doc.presentation.bodySizePt}pt; }\n@page { margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(doc.metadata.title)}</title><style>${style}</style></head><body${doc.metadata.demonstration ? "" : ` class="document-theme" data-template="${escapeHtml(doc.presentation.templateId)}" data-orientation="${settings.orientation}" data-table-style="${settings.tableStyle}"`}><main id="source">${doc.metadata.demonstration ? `<section class="cover ${doc.metadata.demonstration ? "demo-cover" : ""}">${doc.metadata.demonstration ? '<div class="demo-logo" aria-label="Logotipo ficticio">M<span>DEMO</span></div>' : ""}<p class="institution">${escapeHtml(doc.institution.name)}</p><p>${escapeHtml(doc.cover.school)}<br>${escapeHtml(doc.cover.degree)}</p><div class="cover-title"><p>${doc.metadata.demonstration ? "Documento de prueba" : "Memoria académica"}</p><h1>${escapeHtml(doc.metadata.title)}</h1><p>${escapeHtml(doc.cover.subtitle)}</p></div><div class="cover-author">${doc.cover.authors.map(escapeHtml).join("<br>")}<p>${escapeHtml(doc.cover.tutor)}</p></div><p class="cover-date">${escapeHtml(doc.cover.date)}</p>${doc.metadata.demonstration ? '<p class="disclaimer">Todos los datos son ficticios. Diseño académico personalizable, sin aprobación institucional.</p>' : ""}</section>` : renderCover(doc)}${refs ? renderToc(refs) : ""}<article class="${doc.metadata.demonstration ? "" : "project-content document-body"}">${doc.blocks.map((b) => blockHtml(b, doc)).join("\n")}${refs ? renderBibliography(refs) : ""}${doc.metadata.demonstration ? '<p class="source-link"><a href="https://pagedjs.org/en/documentation/">Documentación pública de Paged.js</a> (enlace de prueba; no se consulta al generar).</p>' : ""}</article></main></body></html>`;
}
