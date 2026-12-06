import { Extension, Node, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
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
