import { mathjax } from "@mathjax/src/js/mathjax.js";
import { TeX } from "@mathjax/src/js/input/tex.js";
import { SVG } from "@mathjax/src/js/output/svg.js";
import { liteAdaptor } from "@mathjax/src/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js";
import { MathJaxNewcmFont } from "@mathjax/mathjax-newcm-font/js/svg.js";
import "@mathjax/src/js/input/tex/ams/AmsConfiguration.js";
import "@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js";
import "@mathjax/src/js/input/tex/color/ColorConfiguration.js";
export function configureMathLoader(load: (name: string) => Promise<unknown>) {
  mathjax.asyncLoad = load;
}
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
export interface MathSvg {
  svg: string;
  width: number;
  height: number;
  ascent: number;
}
export async function mathSvg(
  latex: string,
  size: number,
  display: boolean,
): Promise<MathSvg> {
  // A fresh input jax prevents user macros from leaking between expressions/documents.
  const input = new TeX({
    packages: ["base", "ams", "newcommand", "color"],
    maxBuffer: 12000,
    maxMacros: 500,
  });
  const output = new SVG({
    fontCache: "none",
    fontData: MathJaxNewcmFont,
    linebreaks: { inline: false },
  });
  const doc = mathjax.document("", { InputJax: input, OutputJax: output });
  const container = await mathjax.handleRetriesFor(() =>
    doc.convert(latex, {
      display,
      em: size,
      ex: size / 2,
      containerWidth: 100000,
    }),
  );
  const source = adaptor.outerHTML(container);
  if (source.includes('data-mml-node="merror"'))
    throw Error(
      "No se ha podido representar una fórmula en el PDF. Revisa su expresión.",
    );
  const svg = source.match(/<svg\b[\s\S]*<\/svg>/)?.[0];
  const box = svg
    ?.match(/viewBox="([^"]+)"/)?.[1]
    ?.split(/\s+/)
    .map(Number);
  if (svg && /\b(?:href|xlink:href)\s*=\s*["'](?!#)/i.test(svg))
    throw Error("La fórmula contiene un recurso externo no permitido.");
  if (!svg || !box || box.length !== 4 || box.some((n) => !Number.isFinite(n)))
    throw Error("No se ha podido calcular el tamaño de una fórmula.");
  const width = (box[2]! / 1000) * size,
    height = (box[3]! / 1000) * size;
  return {
    svg: svg
      .replace(/width="[^"]*"/, `width="${width}pt"`)
      .replace(/height="[^"]*"/, `height="${height}pt"`),
    width,
    height,
    ascent: (-box[1]! / 1000) * size,
  };
}
