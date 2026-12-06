import { unicodeToLatex } from "../academic/unicode-latex.js";
import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { academicHtml } from "../academic/render.js";
import type { FormulaData } from "../academic/data.js";
/** «$» de apertura no escapado ni doble, seguido del LaTeX hasta el cursor. */
const OPENING = /(?:^|[^\\$])\$([^$￼\n]+)$/;
/**
 * Al cerrar `$...$` mientras se escribe, lo convierte en fórmula en línea si el
 * LaTeX es válido. La conversión es un paso propio del historial: deshacer
 * devuelve el texto escrito.
 */
export const InlineMathInput = Extension.create({
  name: "inlineMathInput",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("inlineMathInput"),
        props: {
          handleTextInput(view, from, to, text) {
            if (text !== "$" || from !== to) return false;
            const { state } = view,
              $from = state.doc.resolve(from),
              type = state.schema.nodes.inlineFormula;
            if (
              !type ||
              !$from.parent.isTextblock ||
              $from.parent.type.spec.code ||
              !$from.parent.canReplaceWith(
                $from.index(),
                $from.index(),
                type,
              ) ||
              (state.storedMarks ?? $from.marks()).some((mark) =>
                ["code", "link"].includes(mark.type.name),
              )
            )
              return false;
            const before = state.doc.textBetween(
              $from.start(),
              from,
              undefined,
              "￼",
            );
            const latex = OPENING.exec(before)?.[1];
            if (!latex || latex.trim() !== latex) return false;
            // Símbolos copiados (−, ∞, ≤, ℝ…) se pasan a sus órdenes LaTeX.
            const data: FormulaData = {
              kind: "formula",
              latex: unicodeToLatex(latex),
              display: false,
            };
            try {
              academicHtml(data);
            } catch {
              return false;
            }
            const start = from - latex.length - 1;
            view.dispatch(state.tr.insertText("$", from));
            view.dispatch(
              closeHistory(
                view.state.tr.replaceWith(
                  start,
                  from + 1,
                  type.create({ id: crypto.randomUUID(), data }),
                ),
              ).scrollIntoView(),
            );
            view.dispatch(closeHistory(view.state.tr));
            return true;
          },
        },
      }),
    ];
  },
});
