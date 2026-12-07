import "./math-fonts.js";
import pdfMake from "pdfmake/build/pdfmake.js";
import {
  validateProject,
  type Project,
  type RichNode,
} from "../domain/project.js";
import { academicHtml, renderChart } from "../academic/render.js";
import { referenceContext } from "../scholarly/model.js";
import { tocEntries } from "../scholarly/render.js";
import { resolveStyle } from "../templates/style.js";
import { loadFonts } from "./fonts.js";
import { mathSvg, type MathSvg } from "./math.js";
import { browserDefinition, type Prepared } from "./definition.js";
import { inspectBrowserPdf } from "./inspect.js";
/** Hoja de inicio, posición vertical (0–1) y hojas que ocupa cada bloque. */
export type BlockLayout = Record<
  string,
  { page: number; ratio: number; pages: number }
>;
export async function generateBrowserPdf(
  input: Project,
  onProgress: (message: string) => void = () => {},
  /** Solo maquetar: devuelve dónde cae cada bloque, sin índice ni comprobaciones. */
  layout?: BlockLayout,
) {
  const project = validateProject(input),
    refs = referenceContext(project.content, project.scholarly);
  if (refs.problems.length) throw Error(refs.problems.join(" "));
  const s = resolveStyle(project.presentation);
  onProgress("Cargando las fuentes y preparando los elementos…");
  const fonts = await loadFonts();
  pdfMake.addVirtualFileSystem(fonts.vfs);
  pdfMake.setFonts(fonts.definitions);
  const prepared: Prepared = {
    math: new Map<string, MathSvg>(),
    charts: new Map(),
    metrics: fonts.metrics,
  };
  async function visit(node: RichNode, size: number) {
    const next =
      node.type === "heading"
        ? [s.h1SizePt, s.h2SizePt, s.h3SizePt][(node.attrs?.level ?? 1) - 1]!
        : size;
    const data = node.attrs?.data;
    if (data) {
      academicHtml(data);
      if (data.kind === "formula") {
        const display = node.type === "academicBlock",
          fontSize = display ? s.bodySizePt : next,
          key = `${fontSize}:${display}:${data.latex}`;
        if (!prepared.math.has(key))
          prepared.math.set(key, await mathSvg(data.latex, fontSize, display));
      }
      if (data.kind === "chart")
        prepared.charts.set(node.attrs!.id!, renderChart(data));
    }
    for (const child of node.content ?? []) await visit(child, next);
  }
  await visit(project.content, s.bodySizePt);
  let previous = new Map<string, number>();
  // Si la portada no cabe, se reintenta con huecos y logo más ajustados.
  let coverFit = 1;
  for (let pass = 0; pass < 6; pass++) {
    onProgress(
      pass
        ? "Actualizando el índice con sus páginas reales…"
        : "Maquetando el documento en tu navegador…",
    );
    const definition = browserDefinition(project, prepared, previous, coverFit);
    if (layout) {
      const decide = definition.pageBreakBefore;
      // pdfmake consulta cada nodo ya colocado: se anota dónde quedó cada bloque.
      definition.pageBreakBefore = (node, queries) => {
        const style = (node as { style?: unknown }).style;
        const id =
          typeof style === "string" && style.startsWith("mem-layout-")
            ? style.slice("mem-layout-".length)
            : null;
        if (id && node.startPosition)
          layout[id] = {
            page: node.startPosition.pageNumber,
            ratio: node.startPosition.verticalRatio ?? 0,
            pages: node.pageNumbers?.length ?? 1,
          };
        return decide ? decide(node, queries) : false;
      };
    }
    const buffer = await pdfMake.createPdf(definition).getBuffer();
    if (layout)
      return { bytes: new Uint8Array(buffer), pages: 0 };
    const bytes = new Uint8Array(buffer);
    const actual = await inspectBrowserPdf(bytes);
    if (
      actual.destinations.get("mem-cover-start") !== 0 ||
      (actual.destinations.get("mem-cover-end") ?? 0) !== 0
    ) {
      if (coverFit > 0) {
        coverFit = Math.max(0, coverFit - 0.25);
        pass--;
        continue;
      }
      throw Error(
        "Hay contenido de portada que no cabe en una página. Acorta sus datos antes de exportar.",
      );
    }
    if (!project.scholarly.toc) return { bytes, pages: actual.pages };
    const labels = new Map<string, number>();
    for (const entry of tocEntries(refs)) {
      const physical = actual.destinations.get(entry.anchor);
      if (physical === undefined)
        throw Error(
          "No se ha podido localizar un destino del índice. Revisa los títulos.",
        );
      labels.set(
        entry.anchor,
        s.numberStart + physical - (s.firstPageUnnumbered ? 1 : 0),
      );
    }
    if (
      pass > 0 &&
      [...labels].every(([key, value]) => previous.get(key) === value)
    )
      return { bytes, pages: actual.pages };
    previous = labels;
  }
  throw Error(
    "La paginación del índice no se ha estabilizado. Revisa los títulos o los márgenes.",
  );
}
