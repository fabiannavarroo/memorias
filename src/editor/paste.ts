import katex from "katex";
import { safeLink } from "../domain/project.js";
import {
  looksLikeMath,
  sanitizeLatex,
  textToLatex,
} from "../academic/unicode-latex.js";
const allowed = new Set([
  "P",
  "BR",
  "H1",
  "H2",
  "H3",
  "STRONG",
  "B",
  "EM",
  "I",
  "U",
  "S",
  "STRIKE",
  "CODE",
  "PRE",
  "UL",
  "OL",
  "LI",
  "BLOCKQUOTE",
  "HR",
  "A",
]);
const discard = new Set([
  "SCRIPT",
  "STYLE",
  "IFRAME",
  "OBJECT",
  "EMBED",
  "IMG",
  "SVG",
  "MATH",
  "FORM",
  "INPUT",
  "BUTTON",
  "LINK",
  "META",
  "VIDEO",
  "AUDIO",
  "SOURCE",
]);
/** A template is inert: pasted URLs and scripts cannot load while being cleaned. */
export function cleanPastedHtml(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html.slice(0, 2_000_000);
  function clean(node: globalThis.Node): globalThis.Node {
    if (node.nodeType === globalThis.Node.TEXT_NODE)
      return document.createTextNode(node.textContent ?? "");
    const result = document.createDocumentFragment();
    if (!(node instanceof Element)) return result;
    // Fórmulas de KaTeX, MathJax o MathML conservan su LaTeX de origen.
    const math = mathSource(node);
    if (math) return formula(math.latex, math.display);
    // Imágenes incrustadas en el HTML (no se descarga nada de Internet).
    if (
      node.tagName === "IMG" &&
      /^data:image\/(png|jpeg|webp);base64,/i.test(node.getAttribute("src") ?? "")
    ) {
      const img = document.createElement("img");
      img.setAttribute("data-memorias-image", "");
      img.setAttribute("src", node.getAttribute("src")!);
      img.setAttribute("alt", node.getAttribute("alt") ?? "");
      return img;
    }
    if (discard.has(node.tagName)) return result;
    const target = allowed.has(node.tagName)
      ? document.createElement(node.tagName.toLowerCase())
      : result;
    if (target instanceof Element) {
      if (node.tagName === "A" && safeLink(node.getAttribute("href") ?? ""))
        target.setAttribute("href", node.getAttribute("href")!);
      if (["P", "H1", "H2", "H3"].includes(node.tagName)) {
        const align = (node as HTMLElement).style.textAlign;
        if (["left", "center", "right", "justify"].includes(align))
          target.setAttribute("style", `text-align:${align}`);
      }
    }
    for (const child of node.childNodes) target.appendChild(clean(child));
    return target;
  }
  const container = document.createElement("div");
  for (const node of template.content.childNodes) container.append(clean(node));
  convertMathLines(container);
  return container.innerHTML;
}
/** LaTeX de una fórmula pegada, si el elemento lo es. */
function mathSource(node: Element): { latex: string; display: boolean } | null {
  const isMath =
    node.tagName === "MATH" ||
    node.classList.contains("katex") ||
    node.classList.contains("katex-display") ||
    node.classList.contains("MathJax") ||
    node.classList.contains("mwe-math-element");
  if (!isMath) return null;
  const annotation = node.querySelector(
    'annotation[encoding="application/x-tex"]',
  )?.textContent;
  const alt = (node.tagName === "MATH" ? node : node.querySelector("math"))?.getAttribute("alttext");
  let latex = (annotation ?? alt ?? "").trim();
  const wrapped = /^\{\\displaystyle\s*([\s\S]*)\}$/.exec(latex);
  if (wrapped) latex = wrapped[1]!.trim();
  if (!latex) return null;
  const display =
    node.classList.contains("katex-display") ||
    node.getAttribute("display") === "block" ||
    node.querySelector("math[display='block']") !== null;
  return { latex: sanitizeLatex(latex).slice(0, 3000), display };
}
function formula(latex: string, display: boolean): Element {
  const el = document.createElement(display ? "div" : "span");
  el.setAttribute(display ? "data-memorias-latex-block" : "data-memorias-latex", latex);
  // Si el LaTeX no fuera válido, al menos queda el texto.
  el.textContent = latex;
  return el;
}
/** Párrafos que son solo matemáticas escritas como texto pasan a fórmula en línea. */
function convertMathLines(container: Element) {
  for (const p of container.querySelectorAll("p, li")) {
    if (p.querySelector("[data-memorias-latex], [data-memorias-latex-block], img")) continue;
    const text = p.textContent ?? "";
    if (!looksLikeMath(text)) continue;
    const latex = textToLatex(text);
    try {
      katex.renderToString(latex, { throwOnError: true, strict: "error", trust: false });
    } catch {
      continue;
    }
    p.replaceChildren(formula(latex, false));
  }
}
/** Texto plano a HTML de párrafos, para pasarlo por el mismo limpiador. */
export function plainTextToHtml(text: string): string {
  const escape = (s: string) =>
    s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => `<p>${escape(line)}</p>`)
    .join("");
}
/** ¿Merece la pena convertir este texto plano al pegarlo? */
export const hasMathLines = (text: string) =>
  text.split(/\r?\n/).some((line) => looksLikeMath(line));
