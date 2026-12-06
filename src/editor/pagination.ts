import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
/**
 * Vista por páginas: separa la hoja continua en hojas A4 independientes.
 *
 * Mide los bloques de primer nivel y coloca, delante del primero que no cabe,
 * un separador con el final de la hoja, el hueco gris y el margen superior de
 * la siguiente. Es una aproximación por bloques: un párrafo que en el PDF se
 * partiría pasa entero a la hoja siguiente, y un bloque más alto que una hoja
 * se deja continuo. El PDF sigue siendo la referencia exacta.
 */
interface Gap {
  /** Posición del bloque que abre la hoja nueva (o el final del documento). */
  pos: number;
  /** Espacio en blanco que completa la hoja anterior. */
  fill: number;
  /** Número de la hoja que termina en este separador. */
  page: number;
  /** El último separador solo completa la hoja, sin hueco ni margen. */
  last: boolean;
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
const EMPTY: Layout = { gaps: [], top: 0, bottom: 0, side: 0, right: 0 };
const same = (a: Layout, b: Layout) => JSON.stringify(a) === JSON.stringify(b);
function separator(gap: Gap, layout: Layout): HTMLElement {
  const el = document.createElement("div");
  el.className = gap.last ? "page-gap page-end" : "page-gap";
  el.contentEditable = "false";
  el.setAttribute("aria-hidden", "true");
  el.style.marginLeft = `-${layout.side}px`;
  el.style.marginRight = `-${layout.right}px`;
  const end = document.createElement("div");
  end.className = "page-gap-end";
  // El margen inferior de la última hoja ya lo pone el propio editor.
  end.style.height = `${gap.fill + (gap.last ? 0 : layout.bottom)}px`;
  el.append(end);
  if (!gap.last) {
    const band = document.createElement("div");
    band.className = "page-gap-band";
    band.style.height = `${SPACE}px`;
    const start = document.createElement("div");
    start.style.height = `${layout.top}px`;
    el.append(band, start);
  }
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
          key: `page-${g.page}-${g.fill}-${g.last}-${layout.top}-${layout.bottom}-${layout.side}`,
        }),
      ),
  );
}
/** Calcula dónde empieza cada hoja a partir de la posición natural de los bloques. */
function measure(view: EditorView): Layout {
  const dom = view.dom as HTMLElement;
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
  if (!dom.offsetWidth || content < 100) return EMPTY;
  // Los separadores actuales no cuentan: se mide la posición sin ellos.
  const gaps = [...dom.querySelectorAll<HTMLElement>(":scope > .page-gap")].map(
    (g) => ({ at: g.offsetTop, height: g.offsetHeight }),
  );
  const natural = (el: HTMLElement) =>
    el.offsetTop -
    gaps.filter((g) => g.at < el.offsetTop).reduce((a, g) => a + g.height, 0);
  const result: Gap[] = [];
  let pageEnd = top + content,
    shift = 0,
    number = 1,
    forced = false,
    first = true,
    used = top;
  view.state.doc.forEach((node, offset) => {
    const el = view.nodeDOM(offset);
    if (!(el instanceof HTMLElement)) return;
    const start = natural(el) + shift,
      end = start + el.offsetHeight;
    const overflow = end > pageEnd && el.offsetHeight <= content;
    if (!first && (forced || overflow)) {
      const fill = Math.max(0, pageEnd - start);
      result.push({ pos: offset, fill, page: number, last: false });
      const added = fill + bottom + SPACE + top;
      shift += added;
      number += 1;
      pageEnd = start + added + content;
    } else {
      // Un bloque más alto que una hoja continúa en las siguientes.
      while (end > pageEnd) pageEnd += content;
    }
    forced = node.type.name === "pageBreak";
    first = false;
    used = natural(el) + shift + el.offsetHeight;
  });
  result.push({
    pos: view.state.doc.content.size,
    fill: Math.max(0, Math.round(pageEnd - used)),
    page: number,
    last: true,
  });
  return {
    gaps: result.map((g) => ({ ...g, fill: Math.round(g.fill) })),
    top: Math.round(top),
    bottom: Math.round(bottom),
    side: Math.round(side),
    right: Math.round(right),
  };
}
export const Pagination = Extension.create<{
  onPages: (pages: number) => void;
}>({
  name: "pagination",
  addOptions() {
    return { onPages: () => {} };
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
              const next = measure(view);
              options.onPages(next.gaps.length || 1);
              const shown = view.dom.querySelectorAll(":scope > .page-gap");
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
          // Imágenes, fuentes y cambios de ancho alteran la altura de la hoja.
          const observer = new ResizeObserver(schedule);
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
              view.dom.removeEventListener("load", schedule, true);
            },
          };
        },
      }),
    ];
  },
});
