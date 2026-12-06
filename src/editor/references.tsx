import { Extension, Node } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { useContext } from "react";
import type { RichNode } from "../domain/project.js";
import { referenceText, type ReferenceContext } from "../scholarly/model.js";
import { ScholarlyContext } from "../ui/ScholarlyContext.js";
export const sectionKey = new PluginKey<ReferenceContext | null>(
  "sectionNumbers",
);
export const SectionNumbers = Extension.create({
  name: "sectionNumbers",
  addProseMirrorPlugins() {
    return [
      new Plugin<ReferenceContext | null>({
        key: sectionKey,
        state: {
          init: () => null,
          apply: (tr, previous) =>
            (tr.getMeta(sectionKey) as ReferenceContext | undefined) ??
            previous,
        },
        props: {
          decorations(state) {
            const context = sectionKey.getState(state);
            if (!context?.settings.sectionNumbers) return DecorationSet.empty;
            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.type.name === "heading") {
                const prefix = context.headings.get(String(node.attrs.id));
                if (prefix)
                  decorations.push(
                    Decoration.node(pos, pos + node.nodeSize, {
                      "data-section-number": prefix,
                    }),
                  );
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
export function ensureBlockIds(editor: import("@tiptap/core").Editor) {
  const tr = editor.state.tr,
    seen = new Set<string>();
  editor.state.doc.descendants((node, pos) => {
    if (!Object.hasOwn(node.attrs, "id")) return;
    const id: unknown = node.attrs.id;
    if (typeof id !== "string" || seen.has(id)) {
      const next = crypto.randomUUID();
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: next });
      seen.add(next);
    } else seen.add(id);
  });
  if (tr.docChanged) editor.view.dispatch(tr);
}
type Options = { onEdit: (pos: number, node: RichNode) => void };
function ReferenceView(props: NodeViewProps) {
  const context = useContext(ScholarlyContext),
    node = props.node.toJSON() as RichNode;
  const label = context ? referenceText(node, context) : "[Referencia]";
  return (
    <NodeViewWrapper
      as="span"
      contentEditable={false}
      className={`reference-node ${props.selected ? "is-selected" : ""} ${label.startsWith("[Destino") || label.startsWith("[Cita sin") ? "unresolved" : ""}`}
    >
      <span className="reference-node-label">{label}</span>
      {props.selected ? (
        <span className="reference-node-actions">
          <button
            type="button"
            onClick={() => {
              const pos = props.getPos();
              if (pos !== undefined)
                (props.extension.options as Options).onEdit(pos, node);
            }}
          >
            Editar {node.type === "citation" ? "cita" : "referencia"}
          </button>
          <button
            type="button"
            className="danger-text"
            onClick={() => props.deleteNode()}
          >
            Eliminar {node.type === "citation" ? "cita" : "referencia"}
          </button>
          {node.type === "crossReference" ? (
            <button
              type="button"
              onClick={() => {
                const target = node.attrs?.targetId;
                let found: number | undefined;
                props.editor.state.doc.descendants((n, pos) => {
                  if (n.attrs.id === target) found = pos;
                });
                if (found !== undefined)
                  props.editor
                    .chain()
                    .focus()
                    .setTextSelection(found + 1)
                    .run();
              }}
            >
              Ir al destino
            </button>
          ) : null}
        </span>
      ) : null}
    </NodeViewWrapper>
  );
}
function referenceNode(name: "citation" | "crossReference") {
  return Node.create<Options>({
    name,
    group: "inline",
    inline: true,
    atom: true,
    selectable: true,
    addOptions() {
      return { onEdit: () => {} };
    },
    addAttributes() {
      return name === "citation"
        ? { referenceId: { default: "" }, locator: { default: "" } }
        : { targetId: { default: "" } };
    },
    parseHTML() {
      return [];
    },
    renderHTML() {
      return ["span", {}, "[Referencia]"];
    },
    addNodeView() {
      return ReactNodeViewRenderer(ReferenceView);
    },
  });
}
export const Citation = referenceNode("citation");
export const CrossReference = referenceNode("crossReference");
