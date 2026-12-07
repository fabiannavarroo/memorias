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
  /** Fila de tabla delante de la que empieza la hoja (la dibuja la tabla). */
  row?: number;
  /** Lo que el separador sobresale de su contenedor para llegar al borde. */
  left?: number;
  right?: number;
}
/** Hoja nueva dentro de una tabla, delante de la fila `row`. */
export interface RowGap {
  row: number;
  /** Alturas de: final de la hoja, hueco entre hojas y margen superior. */
  end: number;
  band: number;
  start: number;
  left: number;
  right: number;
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
/** Bloques que se parten entre sus elementos: listas, citas y tablas. */
const LISTS = new Set(["bulletList", "orderedList", "taskList"]);
const ITEMS = new Set(["listItem", "taskItem"]);
/** Filas de tabla con la hoja nueva que empieza delante de cada una. */
export function rowGapsOf(
  decorations: readonly unknown[] | undefined,
): RowGap[] {
  for (const d of decorations ?? []) {
    const rows = (d as { spec?: { pageRows?: RowGap[] } }).spec?.pageRows;
    if (rows) return rows;
  }
  return [];
}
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
  el.style.marginLeft = `-${gap.left ?? layout.side}px`;
  el.style.marginRight = `-${gap.right ?? layout.right}px`;
  const part = (className: string, height: number) => {
    const child = document.createElement("span");
    child.className = className;
    child.style.height = `${height}px`;
    return child;
  };
  // El margen inferior de la última hoja ya lo pone el propio editor.
  el.append(part("page-gap-end", gap.fill + (gap.last ? 0 : layout.bottom)));
  if (!gap.last)
    el.append(part("page-gap-band", SPACE), part("page-gap-start", layout.top));
  return el;
}
function decorations(state: EditorState): DecorationSet {
  const layout = key.getState(state) ?? EMPTY;
  const size = state.doc.content.size;
  const widgets = layout.gaps
    .filter((g) => g.pos <= size && g.row === undefined)
    .map((g) =>
      Decoration.widget(g.pos, () => separator(g, layout), {
        side: g.last ? 1 : -1,
        ignoreSelection: true,
        key: `page-${g.page}-${g.fill}-${g.last}-${g.inline}-${g.left}-${g.right}-${layout.top}-${layout.bottom}-${layout.side}`,
      }),
    );
  // Las tablas son un único nodo: reciben sus saltos y los dibujan entre filas.
  const rows = new Map<number, RowGap[]>();
  for (const g of layout.gaps) {
    if (g.row === undefined) continue;
    const list = rows.get(g.pos) ?? [];
    list.push({
      row: g.row,
      end: g.fill + layout.bottom,
      band: SPACE,
      start: layout.top,
      left: g.left ?? layout.side,
      right: g.right ?? layout.right,
    });
    rows.set(g.pos, list);
  }
  const nodes = [...rows].flatMap(([pos, pageRows]) => {
    const node = state.doc.nodeAt(pos);
    return node && pos + node.nodeSize <= size
      ? [Decoration.node(pos, pos + node.nodeSize, {}, { pageRows })]
      : [];
  });
  return DecorationSet.create(state.doc, [...widgets, ...nodes]);
}
interface Cut {
  /** Posición del documento donde se pone el separador. */
  pos: number;
  /** Fila de la tabla, si el corte es entre filas. */
  row?: number;
  /** Altura natural, respecto a la hoja, donde empieza la parte siguiente. */
  top: number;
  left: number;
  right: number;
  /** Hoja del PDF donde empieza esa parte, si se conoce. */
  page?: number;
}
/**
 * Dónde se puede partir un bloque que no es un párrafo: entre los elementos de
 * una lista (también anidados), entre los bloques de una cita o entre las filas
 * de una tabla. Devuelve los cortes ordenados de arriba abajo.
 */
function cutsOf(
  view: EditorView,
  node: import("@tiptap/pm/model").Node,
  offset: number,
  el: HTMLElement,
  sheet: DOMRect,
  pageOf: (node: import("@tiptap/pm/model").Node) => number | undefined,
): Cut[] {
  const origin = sheet.top;
  const edges = (container: Element) => {
    const rect = container.getBoundingClientRect(),
      css = getComputedStyle(container);
    return {
      left: Math.max(
        0,
        rect.left +
          (parseFloat(css.paddingLeft) || 0) +
          (parseFloat(css.borderLeftWidth) || 0) -
          sheet.left,
      ),
      right: Math.max(
        0,
        sheet.right -
          (rect.right -
            (parseFloat(css.paddingRight) || 0) -
            (parseFloat(css.borderRightWidth) || 0)),
      ),
    };
  };
  const cuts: Cut[] = [];
  const top = el.getBoundingClientRect().top - origin;
  if (node.type.name === "academicBlock") {
    const table = el.querySelector("table");
    if (!table) return [];
    const rows = [...table.querySelectorAll(":scope > tbody > tr")].filter(
      (tr) => !tr.classList.contains("page-gap-row"),
    );
    const { header } = (node.attrs.data ?? {}) as { header?: boolean };
    const box = table.getBoundingClientRect();
    const left = Math.max(0, box.left - sheet.left),
      right = Math.max(0, sheet.right - box.right);
    // El encabezado no se queda solo al final de una hoja.
    rows.forEach((tr, row) => {
      if (row < (header ? 2 : 1)) return;
      cuts.push({
        pos: offset,
        row,
        top: tr.getBoundingClientRect().top - origin,
        left,
        right,
      });
    });
    return cuts;
  }
  const list = LISTS.has(node.type.name);
  if (!list && node.type.name !== "blockquote") return [];
  node.descendants((child, pos, parent) => {
    const usable = list
      ? ITEMS.has(child.type.name)
      : parent === node && child.isBlock;
    if (usable) {
      const at = offset + 1 + pos;
      const dom = view.nodeDOM(at);
      if (dom instanceof HTMLElement && dom.parentElement) {
        const childTop = dom.getBoundingClientRect().top - origin;
        const page = pageOf(child);
        if (childTop > top + 1)
          cuts.push({
            pos: at,
            top: childTop,
            ...edges(dom.parentElement),
            ...(page === undefined ? {} : { page }),
          });
      }
    }
    // En una cita solo cuentan sus bloques directos.
    return list || parent !== node;
  });
  return cuts.sort((a, b) => a.top - b.top);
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
  for (
    let n = walker.nextNode() as Text | null;
    n;
    n = walker.nextNode() as Text | null
  ) {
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
function compute(
  view: EditorView,
  dom: HTMLElement,
  map: PageMap | null,
): Layout {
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
  const sheet = dom.getBoundingClientRect();
  const origin = sheet.top;
  const gaps: Gap[] = [];
  // Coordenadas naturales; `shift` es lo que añaden los separadores ya puestos.
  let pageEnd = top + content,
    shift = 0,
    number = 1,
    forced = false,
    first = true,
    used = top,
    pdfPage: number | null = null,
    // Parte inferior (natural) de las figuras con texto al lado ya colocadas.
    floatBottom = -Infinity;
  const breakAt = (
    pos: number,
    at: number,
    inline: boolean,
    extra: Partial<Gap> = {},
    next: Element | null = null,
  ) => {
    // El separador no pasa por detrás de una figura que flota: se coloca
    // debajo de ella (clear) y lo que sigue baja lo mismo.
    const clearance = Math.max(0, floatBottom + shift - at);
    // Con el separador en medio, los márgenes de los dos bloques ya no se
    // solapan: el separador empieza tras el margen del anterior y el bloque
    // siguiente conserva el suyo en la hoja nueva.
    const { before, after } = margins(next);
    const lifted = Math.max(before, after) - before;
    // Lo que se sale un poco ocupa el margen inferior y la hoja sigue siendo A4.
    const room = Math.max(-bottom - lifted, pageEnd - at - clearance);
    gaps.push({
      pos,
      fill: room + lifted,
      page: number,
      last: false,
      inline,
      ...extra,
    });
    const added = clearance + room + bottom + SPACE + top + after;
    shift += added;
    number += 1;
    pageEnd = at + added - after + content;
    floatBottom = -Infinity;
  };
  const floating = (el: unknown) =>
    el instanceof HTMLElement && el.hasAttribute("data-wrap");
  /**
   * Margen de un lado de un bloque, contando el de su primer (o último) hijo
   * cuando atraviesa al padre: un bloque sin relleno ni borde lo comparte.
   */
  const edge = (el: Element, side: "Top" | "Bottom") => {
    let margin = 0;
    for (let node: Element | null = el; node;) {
      const css = getComputedStyle(node);
      // Un hijo oculto, posicionado o flotante no comparte su margen.
      if (
        node !== el &&
        (css.display === "none" ||
          css.position === "absolute" ||
          css.position === "fixed" ||
          css.float !== "none")
      )
        break;
      margin = Math.max(margin, parseFloat(css[`margin${side}`]) || 0);
      if (
        (parseFloat(css[`padding${side}`]) || 0) > 0 ||
        (parseFloat(css[`border${side}Width`]) || 0) > 0 ||
        css.display !== "block"
      )
        break;
      node = side === "Top" ? node.firstElementChild : node.lastElementChild;
    }
    return margin;
  };
  /** Margen inferior del bloque anterior y superior del siguiente. */
  const margins = (next: Element | null) => {
    if (!next) return { before: 0, after: 0 };
    let prev = next.previousElementSibling;
    // Los separadores (ocultos al medir) y los bloques vacíos no cuentan.
    while (
      prev &&
      (prev.classList.contains("page-gap") ||
        (prev instanceof HTMLElement && prev.offsetHeight === 0))
    )
      prev = prev.previousElementSibling;
    return {
      before: prev && !floating(prev) ? edge(prev, "Bottom") : 0,
      after: edge(next, "Top"),
    };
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
    const cuts = SPLITTABLE.has(node.type.name)
      ? []
      : cutsOf(view, node, offset, el, sheet, (child) => infoOf(child)?.page);
    const lineHeight =
      parseFloat(getComputedStyle(el).lineHeight) ||
      parseFloat(getComputedStyle(el).fontSize) * 1.4;
    // Las figuras de una misma fila van juntas: decide la primera con la
    // altura de la más alta y entre ellas no se corta.
    const float = floating(el);
    const previous = index > 0 ? view.nodeDOM(nodes[index - 1]!.offset) : null;
    const inRow =
      float &&
      floating(previous) &&
      Math.abs(
        (previous as HTMLElement).getBoundingClientRect().top - rect.top,
      ) < 2;
    let extent = height;
    for (const next of float ? nodes.slice(index + 1) : []) {
      const nextEl = view.nodeDOM(next.offset);
      if (!floating(nextEl)) break;
      const box = (nextEl as HTMLElement).getBoundingClientRect();
      if (Math.abs(box.top - rect.top) >= 2) break;
      extent = Math.max(extent, box.height);
    }
    // ¿Empieza este bloque en una hoja nueva?
    let newPage = forced;
    if (map && pdfPage !== null) {
      if (info) newPage ||= info.page > pdfPage;
      // Salvaguarda: si aquí ocupa más que en el PDF y se sale de la hoja
      // (más allá del margen inferior), pasa a la siguiente.
      const head = cuts.length
        ? cuts[0]!.top - naturalTop
        : SPLITTABLE.has(node.type.name)
          ? Math.min(height, lineHeight * MIN_LINES)
          : extent;
      if (!newPage && head <= content && start + head > pageEnd + bottom) {
        newPage = true;
        pdfPage += 1;
      }
    } else {
      const overflow = start + extent > pageEnd;
      const next = nodes[index + 1];
      const nextEl = next ? view.nodeDOM(next.offset) : null;
      // Un título no se queda solo al final de la hoja.
      const orphanTitle =
        node.type.name === "heading" &&
        nextEl instanceof HTMLElement &&
        start + height + Math.min(nextEl.offsetHeight, lineHeight * 2) >
          pageEnd;
      const linesBefore = Math.floor((pageEnd - start) / lineHeight);
      // Una lista o tabla se parte si al menos su primer elemento cabe.
      const canSplit = cuts.length
        ? cuts[0]!.top - naturalTop <= pageEnd - start
        : SPLITTABLE.has(node.type.name) &&
          linesBefore >= MIN_LINES &&
          height / lineHeight >= MIN_LINES * 2;
      newPage ||= (overflow && extent <= content && !canSplit) || orphanTitle;
    }
    if (inRow) newPage = false;
    // El propio salto de página nunca abre hoja: la abre lo que le sigue.
    if (node.type.name === "pageBreak") newPage = false;
    if (!first && newPage) {
      breakAt(offset, start, false, {}, el);
      start = naturalTop + shift;
    }
    if (info) pdfPage = Math.max(pdfPage ?? info.page, info.page);
    // Párrafos que siguen en la hoja siguiente: se parten entre líneas.
    if (SPLITTABLE.has(node.type.name)) {
      const total = Math.round(height / lineHeight);
      let segment = naturalTop,
        splits = info ? info.pages - 1 : 0;
      for (let guard = 0; guard < 60; guard++) {
        // Primero manda el PDF; después, si aquí ocupa más y se sale de la
        // hoja (más allá del margen inferior), se parte por la medición.
        const pdf = !!info && splits > 0;
        if (!pdf && naturalTop + height + shift <= pageEnd + (map ? bottom : 0))
          break;
        const left = Math.round((naturalTop + height - segment) / lineHeight);
        let fit = Math.floor((pageEnd - (segment + shift)) / lineHeight);
        // Con la maquetación del PDF se reparte en la misma proporción: lo que
        // queda al final de su hoja frente a lo que ocupa al principio de la
        // siguiente (hasta donde empieza el bloque que va detrás).
        if (pdf && segment === naturalTop) {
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
        // Sin maquetación del PDF: al menos dos líneas a cada lado, como Chromium.
        // Con ella se sigue al PDF aunque deje una línea suelta.
        const least = pdf ? 1 : MIN_LINES;
        fit = Math.min(fit, left - least);
        if (fit < least || total < least * 2) break;
        const line = lineStart(view, el, segment + fit * lineHeight, origin);
        if (!line || line.top <= segment + 1) break;
        breakAt(line.pos, line.top + shift, true);
        segment = line.top;
        if (pdf) splits -= 1;
        if (pdfPage !== null) pdfPage += 1;
      }
    }
    // Listas, citas y tablas que siguen en la hoja siguiente: se parten entre
    // elementos o filas. Si el PDF parte el bloque y aquí no se puede, la hoja
    // del PDF no se da por empezada: la abre el bloque siguiente.
    if (cuts.length) {
      let segment = naturalTop,
        next = 0,
        splits = info ? info.pages - 1 : 0;
      for (let guard = 0; guard < 400; guard++) {
        const pdf = !!info && splits > 0;
        if (!pdf && naturalTop + height + shift <= pageEnd + (map ? bottom : 0))
          break;
        // Altura natural donde termina la hoja actual.
        let limit = pageEnd - shift;
        if (pdf && segment === naturalTop) {
          const after = nextInfo(index);
          const head = 1 - info.ratio;
          const share =
            after && info.pages === 2 && after.page === info.page + 1
              ? head / (head + Math.max(after.ratio, 0.001))
              : null;
          limit =
            naturalTop + (share !== null ? share * height : head * content);
        }
        while (next < cuts.length && cuts[next]!.top <= segment + 1) next += 1;
        if (next >= cuts.length) break;
        // El último corte que aún cabe; si ninguno cabe, el primero posible.
        let pick = next;
        // Si el PDF dice en qué hoja cae cada elemento, se corta donde él.
        const exact =
          !pdf || pdfPage === null
            ? -1
            : cuts.findIndex(
                (c, i) =>
                  i >= next && c.page !== undefined && c.page > pdfPage!,
              );
        if (exact >= 0) pick = exact;
        else
          while (pick + 1 < cuts.length && cuts[pick + 1]!.top <= limit + 1)
            pick += 1;
        const cut = cuts[pick]!;
        breakAt(
          cut.pos,
          cut.top + shift,
          false,
          {
            ...(cut.row === undefined ? {} : { row: cut.row }),
            left: Math.round(cut.left),
            right: Math.round(cut.right),
          },
          cut.row === undefined
            ? (view.nodeDOM(cut.pos) as Element | null)
            : null,
        );
        segment = cut.top;
        next = pick + 1;
        if (pdf) splits -= 1;
        if (pdfPage !== null) pdfPage += 1;
      }
    }
    // Un bloque más alto que una hoja (imagen) continúa en las siguientes.
    else if (height > content && !SPLITTABLE.has(node.type.name))
      while (start + height > pageEnd) pageEnd += content;
    if (float) floatBottom = Math.max(floatBottom, naturalTop + height);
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
          apply: (tr, value) =>
            (tr.getMeta(key) as Layout | undefined) ?? value,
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
