import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
/**
 * Vista por páginas: separa la hoja continua en hojas A4 independientes.
 *
 * Mide la hoja sin separadores y coloca uno donde termina cada página: delante
 * del bloque que pasa entero a la siguiente o dentro de un párrafo, en la línea
 * donde el PDF lo parte (como mínimo dos líneas a cada lado). Si se conoce la
 * maquetación real del PDF (`PageMap`), sus saltos mandan sobre la medición.
 */
export interface PageMap {
  /** Por identificador de bloque: hoja de inicio, posición y hojas ocupadas. */
  blocks: Record<string, { page: number; ratio: number; pages: number }>;
}
interface Gap {
  /** Posición donde empieza la hoja nueva (o el final del documento). */
  pos: number;
  /** Espacio en blanco que completa la hoja anterior. */
  fill: number;
  page: number;
  /** El último separador solo completa la hoja, sin hueco ni margen. */
  last: boolean;
  /** Separador dentro de un párrafo, entre dos líneas. */
  inline: boolean;
}
interface Layout {
  gaps: Gap[];
  top: number;
  bottom: number;
  side: number;
  right: number;
}
const key = new PluginKey<Layout>("pagination");
const SPACE = 28;
const MIN_LINES = 2;
const EMPTY: Layout = { gaps: [], top: 0, bottom: 0, side: 0, right: 0 };
const same = (a: Layout, b: Layout) => JSON.stringify(a) === JSON.stringify(b);
const SPLITTABLE = new Set(["paragraph"]);
const schedulers = new WeakMap<EditorView, () => void>();
/** Vuelve a paginar, por ejemplo al llegar una maquetación nueva del PDF. */
export function repaginate(view: EditorView) {
  schedulers.get(view)?.();
}
function separator(gap: Gap, layout: Layout): HTMLElement {
  const el = document.createElement("span");
  el.className = `page-gap${gap.last ? " page-end" : ""}${gap.inline ? " page-gap-inline" : ""}`;
  el.contentEditable = "false";
  el.setAttribute("aria-hidden", "true");
  el.style.marginLeft = `-${layout.side}px`;
  el.style.marginRight = `-${layout.right}px`;
  const part = (className: string, height: number) => {
    const child = document.createElement("span");
    child.className = className;
    child.style.height = `${height}px`;
    return child;
  };
  // El margen inferior de la última hoja ya lo pone el propio editor.
  el.append(part("page-gap-end", gap.fill + (gap.last ? 0 : layout.bottom)));
  if (!gap.last)
    el.append(
      part("page-gap-band", SPACE),
      part("page-gap-start", layout.top),
    );
  return el;
}
function decorations(state: EditorState): DecorationSet {
  const layout = key.getState(state) ?? EMPTY;
  return DecorationSet.create(
    state.doc,
    layout.gaps
      .filter((g) => g.pos <= state.doc.content.size)
      .map((g) =>
        Decoration.widget(g.pos, () => separator(g, layout), {
          side: g.last ? 1 : -1,
          ignoreSelection: true,
          key: `page-${g.page}-${g.fill}-${g.last}-${g.inline}-${layout.top}-${layout.bottom}-${layout.side}`,
        }),
      ),
  );
}
/** Primera posición de texto cuya línea empieza en `y` o más abajo. */
function lineStart(
  view: EditorView,
  el: HTMLElement,
  y: number,
  origin: number,
): { pos: number; top: number } | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement?.closest("[contenteditable='false']")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const range = document.createRange();
  const topOf = (node: Text, i: number) => {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
    return rect.top - origin;
  };
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const length = n.data.length;
    if (!length || topOf(n, length - 1) < y - 1) continue;
    let low = 0,
      high = length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (topOf(n, mid) >= y - 1) high = mid;
      else low = mid + 1;
    }
    return { pos: view.posAtDOM(n, low), top: topOf(n, low) };
  }
  return null;
}
function measure(view: EditorView, map: PageMap | null): Layout {
  const dom = view.dom as HTMLElement;
  if (!dom.offsetWidth) return EMPTY;
  // Se mide sin separadores: la posición natural de cada línea.
  dom.classList.add("paginating");
  try {
    return compute(view, dom, map);
  } finally {
    dom.classList.remove("paginating");
  }
}
function compute(view: EditorView, dom: HTMLElement, map: PageMap | null): Layout {
  const css = getComputedStyle(dom);
  const top = parseFloat(css.paddingTop) || 0,
    bottom = parseFloat(css.paddingBottom) || 0,
    side = parseFloat(css.paddingLeft) || 0,
    right = parseFloat(css.paddingRight) || 0;
  const landscape =
    dom.closest("[data-orientation]")?.getAttribute("data-orientation") ===
    "landscape";
  const page = dom.offsetWidth * (landscape ? 210 / 297 : 297 / 210);
  const content = page - top - bottom;
  if (content < 100) return EMPTY;
  const origin = dom.getBoundingClientRect().top;
  const gaps: Gap[] = [];
  // Coordenadas naturales; `shift` es lo que añaden los separadores ya puestos.
  let pageEnd = top + content,
    shift = 0,
    number = 1,
    forced = false,
    first = true,
    used = top,
    pdfPage: number | null = null;
  const breakAt = (pos: number, at: number, inline: boolean) => {
    const fill = Math.max(0, pageEnd - at);
    gaps.push({ pos, fill, page: number, last: false, inline });
    const added = fill + bottom + SPACE + top;
    shift += added;
    number += 1;
    pageEnd = at + added + content;
  };
  const nodes: { node: import("@tiptap/pm/model").Node; offset: number }[] = [];
  view.state.doc.forEach((node, offset) => nodes.push({ node, offset }));
  const infoOf = (node: import("@tiptap/pm/model").Node) => {
    if (!map) return undefined;
    let info = map.blocks[String(node.attrs.id ?? "")];
    // Listas y citas: vale la marca de su primer elemento con identificador.
    if (!info)
      node.descendants((child) => {
        info ??= map.blocks[String(child.attrs.id ?? "")];
        return !info;
      });
    return info;
  };
  const nextInfo = (index: number) => {
    for (const next of nodes.slice(index + 1)) {
      const info = infoOf(next.node);
      if (info) return info;
    }
    return undefined;
  };
  nodes.forEach(({ node, offset }, index) => {
    const el = view.nodeDOM(offset);
    if (!(el instanceof HTMLElement)) return;
    const rect = el.getBoundingClientRect();
    const naturalTop = rect.top - origin,
      height = rect.height;
    let start = naturalTop + shift;
    const info = infoOf(node);
    const lineHeight =
      parseFloat(getComputedStyle(el).lineHeight) ||
      parseFloat(getComputedStyle(el).fontSize) * 1.4;
    // ¿Empieza este bloque en una hoja nueva?
    let newPage = forced;
    if (info && pdfPage !== null) newPage ||= info.page > pdfPage;
    else if (!map || pdfPage === null) {
      const overflow = start + height > pageEnd;
      const next = nodes[index + 1];
      const nextEl = next ? view.nodeDOM(next.offset) : null;
      // Un título no se queda solo al final de la hoja.
      const orphanTitle =
        node.type.name === "heading" &&
        nextEl instanceof HTMLElement &&
        start + height + Math.min(nextEl.offsetHeight, lineHeight * 2) > pageEnd;
      const linesBefore = Math.floor((pageEnd - start) / lineHeight);
      const canSplit =
        SPLITTABLE.has(node.type.name) &&
        linesBefore >= MIN_LINES &&
        height / lineHeight >= MIN_LINES * 2;
      newPage ||=
        (overflow && height <= content && !canSplit) || orphanTitle;
    }
    // El propio salto de página nunca abre hoja: la abre lo que le sigue.
    if (node.type.name === "pageBreak") newPage = false;
    if (!first && newPage) {
      breakAt(offset, start, false);
      start = naturalTop + shift;
    }
    if (info) pdfPage = info.page;
    // Párrafos que siguen en la hoja siguiente: se parten entre líneas.
    if (SPLITTABLE.has(node.type.name)) {
      const total = Math.round(height / lineHeight);
      let segment = naturalTop,
        splits = info ? info.pages - 1 : Infinity;
      for (let guard = 0; guard < 60 && splits > 0; guard++) {
        const left = Math.round((naturalTop + height - segment) / lineHeight);
        let fit = Math.floor((pageEnd - (segment + shift)) / lineHeight);
        // Con la maquetación del PDF se reparte en la misma proporción: lo que
        // queda al final de su hoja frente a lo que ocupa al principio de la
        // siguiente (hasta donde empieza el bloque que va detrás).
        if (info && segment === naturalTop) {
          const after = nextInfo(index);
          const head = 1 - info.ratio;
          const share =
            after && info.pages === 2 && after.page === info.page + 1
              ? head / (head + Math.max(after.ratio, 0.001))
              : null;
          fit =
            share !== null
              ? Math.round(share * total)
              : Math.floor((head * content) / lineHeight);
        }
        if (!info && left <= fit) break;
        // Sin maquetación del PDF: al menos dos líneas a cada lado, como Chromium.
        // Con ella se sigue al PDF aunque deje una línea suelta.
        const least = info ? 1 : MIN_LINES;
        fit = Math.min(fit, left - least);
        if (fit < least || total < least * 2) break;
        const line = lineStart(view, el, segment + fit * lineHeight, origin);
        if (!line || line.top <= segment + 1) break;
        breakAt(line.pos, line.top + shift, true);
        segment = line.top;
        splits -= 1;
        if (info && pdfPage !== null) pdfPage += 1;
      }
    }
    // Tras un bloque que ocupa varias hojas en el PDF, se sigue en la última.
    if (info && !SPLITTABLE.has(node.type.name))
      pdfPage = info.page + info.pages - 1;
    // Un bloque más alto que una hoja (tabla, imagen) continúa en las siguientes.
    if (height > content && !SPLITTABLE.has(node.type.name))
      while (start + height > pageEnd) pageEnd += content;
    forced = node.type.name === "pageBreak";
    first = false;
    used = naturalTop + shift + height;
  });
  gaps.push({
    pos: view.state.doc.content.size,
    fill: Math.max(0, pageEnd - used),
    page: number,
    last: true,
    inline: false,
  });
  return {
    gaps: gaps.map((g) => ({ ...g, fill: Math.round(g.fill) })),
    top: Math.round(top),
    bottom: Math.round(bottom),
    side: Math.round(side),
    right: Math.round(right),
  };
}
export const Pagination = Extension.create<{
  onPages: (pages: number) => void;
  pageMap: () => PageMap | null;
}>({
  name: "pagination",
  addOptions() {
    return { onPages: () => {}, pageMap: () => null };
  },
  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin<Layout>({
        key,
        state: {
          init: () => EMPTY,
          apply: (tr, value) => (tr.getMeta(key) as Layout | undefined) ?? value,
        },
        props: { decorations },
        view(view) {
          let frame = 0;
          const schedule = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              if (view.isDestroyed) return;
              const next = measure(view, options.pageMap());
              options.onPages(next.gaps.length || 1);
              const shown = view.dom.querySelectorAll(".page-gap");
              // También se redibuja si la hoja aún no muestra los separadores.
              if (
                !same(next, key.getState(view.state) ?? EMPTY) ||
                shown.length !== next.gaps.length
              )
                view.dispatch(
                  view.state.tr
                    .setMeta(key, next)
                    .setMeta("addToHistory", false),
                );
            });
          };
          schedulers.set(view, schedule);
          // Imágenes, fuentes y cambios de ancho alteran la altura de la hoja.
          let width = 0;
          const observer = new ResizeObserver(() => {
            // Solo el ancho cambia la maquetación; la altura la cambian los separadores.
            if (view.dom.offsetWidth !== width) {
              width = view.dom.offsetWidth;
              schedule();
            }
          });
          observer.observe(view.dom);
          view.dom.addEventListener("load", schedule, true);
          void document.fonts?.ready.then(schedule);
          schedule();
          return {
            update(_view, previous) {
              if (previous.doc !== view.state.doc || !key.getState(previous))
                schedule();
            },
            destroy() {
              cancelAnimationFrame(frame);
              observer.disconnect();
              schedulers.delete(view);
              view.dom.removeEventListener("load", schedule, true);
            },
          };
        },
      }),
    ];
  },
});
