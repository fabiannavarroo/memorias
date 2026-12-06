import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
export interface SlashState {
  /** Posición de la barra «/». */
  from: number;
  /** Final de la consulta (posición del cursor). */
  to: number;
  query: string;
}
type Meta = { open: number } | { close: true };
const slashKey = new PluginKey<{ from: number } | null>("slashMenu");
type Options = {
  onState: (state: SlashState | null, view: EditorView | null) => void;
  onKeyDown: (event: KeyboardEvent) => boolean;
};
const inLink = (state: EditorState) =>
  (state.storedMarks ?? state.selection.$from.marks()).some(
    (mark) => mark.type.name === "link",
  );
/** Devuelve la consulta si la barra sigue al principio del párrafo del cursor. */
function current(state: EditorState, from: number): SlashState | null {
  const { selection } = state;
  if (!selection.empty || from + 1 > state.doc.content.size) return null;
  const $cursor = selection.$from;
  if (
    $cursor.parent.type.name !== "paragraph" ||
    $cursor.start() !== from ||
    selection.from <= from ||
    state.doc.textBetween(from, from + 1) !== "/"
  )
    return null;
  const query = state.doc.textBetween(from + 1, selection.from, undefined, "￼");
  if (query.includes("￼") || query.length > 40) return null;
  return { from, to: selection.from, query };
}
/** Menú de inserción al escribir «/» al principio de un párrafo vacío. */
export const SlashMenu = Extension.create<Options>({
  name: "slashMenu",
  addOptions() {
    return { onState: () => {}, onKeyDown: () => false };
  },
  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin<{ from: number } | null>({
        key: slashKey,
        state: {
          init: () => null,
          apply(tr, value, _old, state) {
            const meta = tr.getMeta(slashKey) as Meta | undefined;
            if (meta && "close" in meta) return null;
            const from = meta ? meta.open : value && tr.mapping.map(value.from);
            if (from === null || from === undefined) return null;
            return current(state, from) ? { from } : null;
          },
        },
        props: {
          handleTextInput(view, from, to, text) {
            if (text !== "/" || from !== to) return false;
            const { state } = view,
              $from = state.doc.resolve(from);
            if (
              $from.parent.type.name !== "paragraph" ||
              $from.parent.content.size !== 0 ||
              inLink(state)
            )
              return false;
            view.dispatch(
              state.tr.insertText("/", from).setMeta(slashKey, { open: from }),
            );
            return true;
          },
          handleKeyDown(view, event) {
            if (!slashKey.getState(view.state)) return false;
            if (event.key === "Escape") {
              view.dispatch(view.state.tr.setMeta(slashKey, { close: true }));
              return true;
            }
            return options.onKeyDown(event);
          },
          handleDOMEvents: {
            blur(view) {
              if (slashKey.getState(view.state))
                view.dispatch(view.state.tr.setMeta(slashKey, { close: true }));
              return false;
            },
          },
        },
        view: () => ({
          update(view) {
            const value = slashKey.getState(view.state);
            options.onState(
              value ? current(view.state, value.from) : null,
              view,
            );
          },
          destroy() {
            options.onState(null, null);
          },
        }),
      }),
    ];
  },
});
/** Cierra el menú «/» sin tocar el texto escrito. */
export function closeSlashMenu(view: EditorView) {
  if (slashKey.getState(view.state))
    view.dispatch(view.state.tr.setMeta(slashKey, { close: true }));
}
