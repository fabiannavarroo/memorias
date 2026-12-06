import { Extension } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
export interface SlashState {
  /** Posición del carácter que abre el menú. */
  from: number;
  /** Final de la consulta (posición del cursor). */
  to: number;
  query: string;
}
type Meta = { open: number } | { close: true };
type Options = {
  onState: (state: SlashState | null, view: EditorView | null) => void;
  onKeyDown: (event: KeyboardEvent) => boolean;
};
const keys: PluginKey<{ from: number } | null>[] = [];
const blocked = (state: EditorState, names: string[]) =>
  (state.storedMarks ?? state.selection.$from.marks()).some((mark) =>
    names.includes(mark.type.name),
  );
/** Devuelve la consulta mientras el carácter siga delante del cursor. */
function current(
  state: EditorState,
  from: number,
  char: string,
): SlashState | null {
  const { selection } = state;
  if (!selection.empty || from + 1 > state.doc.content.size) return null;
  const $cursor = selection.$from;
  if (
    $cursor.parent !== state.doc.resolve(from).parent ||
    $cursor.parent.type.spec.code ||
    selection.from <= from ||
    state.doc.textBetween(from, from + 1) !== char
  )
    return null;
  const query = state.doc.textBetween(from + 1, selection.from, undefined, "￼");
  if (query.includes("￼") || query.length > 40) return null;
  return { from, to: selection.from, query };
}
/**
 * Menú que se abre al escribir `char` donde `canOpen` lo permite. Escape lo
 * cierra sin tocar el texto; solo la acción elegida borra el disparador.
 */
function triggerMenu(
  name: string,
  char: string,
  canOpen: (state: EditorState, from: number) => boolean,
) {
  const key = new PluginKey<{ from: number } | null>(name);
  keys.push(key);
  return Extension.create<Options>({
    name,
    addOptions() {
      return { onState: () => {}, onKeyDown: () => false };
    },
    addProseMirrorPlugins() {
      const options = this.options;
      return [
        new Plugin<{ from: number } | null>({
          key,
          state: {
            init: () => null,
            apply(tr, value, _old, state) {
              const meta = tr.getMeta(key) as Meta | undefined;
              if (meta && "close" in meta) return null;
              const from = meta
                ? meta.open
                : value && tr.mapping.map(value.from);
              if (from === null || from === undefined) return null;
              return current(state, from, char) ? { from } : null;
            },
          },
          props: {
            handleTextInput(view, from, to, text) {
              if (text !== char || from !== to) return false;
              if (!canOpen(view.state, from)) return false;
              view.dispatch(
                view.state.tr
                  .insertText(char, from)
                  .setMeta(key, { open: from }),
              );
              return true;
            },
            handleKeyDown(view, event) {
              if (!key.getState(view.state)) return false;
              if (event.key === "Escape") {
                view.dispatch(view.state.tr.setMeta(key, { close: true }));
                return true;
              }
              return options.onKeyDown(event);
            },
            handleDOMEvents: {
              blur(view) {
                if (key.getState(view.state))
                  view.dispatch(view.state.tr.setMeta(key, { close: true }));
                return false;
              },
            },
          },
          view: () => ({
            update(view) {
              const value = key.getState(view.state);
              options.onState(
                value ? current(view.state, value.from, char) : null,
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
}
/** «/» al principio de un párrafo vacío, fuera de enlaces. */
export const SlashMenu = triggerMenu("slashMenu", "/", (state, from) => {
  const $from = state.doc.resolve(from);
  return (
    $from.parent.type.name === "paragraph" &&
    $from.parent.content.size === 0 &&
    !blocked(state, ["link"])
  );
});
/**
 * «@» al empezar una palabra: detrás de un espacio, un signo de apertura o al
 * principio del párrafo. Así no interfiere con direcciones de correo.
 */
export const MentionMenu = triggerMenu("mentionMenu", "@", (state, from) => {
  const $from = state.doc.resolve(from);
  if (
    !$from.parent.isTextblock ||
    $from.parent.type.spec.code ||
    blocked(state, ["link", "code"])
  )
    return false;
  const before = state.doc.textBetween($from.start(), from, undefined, "￼");
  return !before || /[\s([{«"'“]$/.test(before);
});
/** Cierra cualquier menú abierto sin tocar el texto escrito. */
export function closeSlashMenu(view: EditorView) {
  let tr = view.state.tr,
    changed = false;
  for (const key of keys)
    if (key.getState(view.state)) {
      tr = tr.setMeta(key, { close: true });
      changed = true;
    }
  if (changed) view.dispatch(tr);
}
