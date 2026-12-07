import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { clearBefore } from "../academic/data.js";
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: ({ HTMLAttributes }) => [
    "div",
    mergeAttributes(HTMLAttributes, {
      "data-page-break": "true",
      class: "editor-page-break",
      "aria-label": "Salto de página",
    }),
    ["span", {}, "Salto de página"],
  ],
});
export const BlockIdentity = Extension.create({
  name: "blockIdentity",
  addGlobalAttributes() {
    return [
      {
        types: [
          "citation",
          "crossReference",
          "academicBlock",
          "inlineFormula",
          "paragraph",
          "heading",
          "blockquote",
          "codeBlock",
          "bulletList",
          "orderedList",
          "listItem",
          "horizontalRule",
          "pageBreak",
        ],
        attributes: {
          id: {
            default: null,
            parseHTML: () => null,
            renderHTML: (attributes) =>
              attributes.id ? { "data-block-id": String(attributes.id) } : {},
          },
        },
      },
    ];
  },
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("blockIdentity"),
        appendTransaction(transactions, _old, state) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const seen = new Set<string>();
          const tr = state.tr;
          state.doc.descendants((node, pos) => {
            if (!Object.hasOwn(node.attrs, "id")) return;
            const id: unknown = node.attrs.id;
            if (typeof id !== "string" || seen.has(id)) {
              const next = crypto.randomUUID();
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: next });
              seen.add(next);
            } else seen.add(id);
          });
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});

function clearDecorations(doc: PMNode): DecorationSet {
  const nodes: { type: string; attrs: { data?: unknown }; offset: number }[] =
    [];
  doc.forEach((node, offset) =>
    nodes.push({ type: node.type.name, attrs: node.attrs, offset }),
  );
  const decorations = [...clearBefore(nodes)].map((i) =>
    Decoration.widget(
      nodes[i]!.offset,
      () => {
        const el = document.createElement("div");
        el.className = "float-clear";
        el.setAttribute("aria-hidden", "true");
        return el;
      },
      { side: -1, key: `float-clear-${i}` },
    ),
  );
  return DecorationSet.create(doc, decorations);
}
/**
 * Tras una fila de figuras con texto al lado que no deja sitio para escribir,
 * el texto sigue por debajo (igual que en los PDF).
 */
export const FloatClear = Extension.create({
  name: "floatClear",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("floatClear"),
        state: {
          init: (_, state) => clearDecorations(state.doc),
          apply: (tr, old) => (tr.docChanged ? clearDecorations(tr.doc) : old),
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});
