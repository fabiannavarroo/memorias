import { safeLink } from "../domain/project.js";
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
    if (!(node instanceof Element) || discard.has(node.tagName)) return result;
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
  return container.innerHTML;
}
