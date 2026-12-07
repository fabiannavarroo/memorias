import { ScholarlyContext } from "../ui/ScholarlyContext.js";
import { Node } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { useMemo, useContext } from "react";
import {
  KIND_LABELS,
  validateAcademic,
  type AcademicData,
  type FlowFloat,
} from "../academic/data.js";
import { academicHtml } from "../academic/render.js";
import ImageView from "./image-view.js";
import TableView from "./table-view.js";
type Options = {
  onEdit: (pos: number, data: AcademicData, id: string | null) => void;
};
/** Colocación con texto al lado que decide el documento (plugin FigureFlow). */
const floatOf = (props: NodeViewProps): FlowFloat | null => {
  for (const d of props.decorations ?? []) {
    const spec = (d as { spec?: { float?: FlowFloat } }).spec;
    if (spec?.float) return spec.float;
  }
  return null;
};
function AcademicView(props: NodeViewProps) {
  const data = props.node.attrs.data as AcademicData;
  const context = useContext(ScholarlyContext);
  const prefix = context?.byId.get(String(props.node.attrs.id))?.prefix ?? "";
  const html = useMemo(() => {
    try {
      return academicHtml(data, prefix);
    } catch {
      return "<span>Elemento no compatible. Edita sus datos.</span>";
    }
  }, [data, prefix]);
  const inline = props.node.type.name === "inlineFormula";
  function move(direction: -1 | 1) {
    const pos = props.getPos();
    if (pos === undefined) return;
    const $from = props.editor.state.doc.resolve(pos);
    const index = $from.index(),
      parent = $from.parent;
    if (index + direction < 0 || index + direction >= parent.childCount) return;
    const sibling = parent.child(index + direction);
    const target =
      direction === -1
        ? pos - sibling.nodeSize
        : pos + props.node.nodeSize + sibling.nodeSize;
    const tr = props.editor.state.tr.delete(pos, pos + props.node.nodeSize);
    tr.insert(target > pos ? target - props.node.nodeSize : target, props.node);
    props.editor.view.dispatch(tr);
  }
  const pos = props.getPos(),
    resolved = pos === undefined ? null : props.editor.state.doc.resolve(pos),
    index = resolved?.index() ?? 0;
  const edit = () => {
    const p = props.getPos();
    if (p !== undefined)
      (props.extension.options as Options).onEdit(
        p,
        data,
        props.node.attrs.id as string | null,
      );
  };
  if (data.kind === "table" && !inline)
    return (
      <NodeViewWrapper
        as="div"
        className={`academic-node block-node table-node ${props.selected ? "is-selected" : ""}`}
        contentEditable={false}
        data-academic-kind="table"
      >
        <TableView
          props={props}
          data={data}
          prefix={prefix}
          canMoveUp={index > 0}
          canMoveDown={!!resolved && index < resolved.parent.childCount - 1}
          onMove={move}
          onEdit={edit}
        />
      </NodeViewWrapper>
    );
  if ((data.kind === "image" || data.kind === "chart") && !inline)
    return (
      <NodeViewWrapper
        as="div"
        className={`academic-node block-node image-node ${props.selected ? "is-selected" : ""}`}
        contentEditable={false}
        data-academic-kind={data.kind}
      >
        <ImageView
          props={props}
          data={data}
          float={floatOf(props)}
          prefix={prefix}
          canMoveUp={index > 0}
          canMoveDown={!!resolved && index < resolved.parent.childCount - 1}
          onMove={move}
          onEdit={edit}
        />
      </NodeViewWrapper>
    );
  return (
    <NodeViewWrapper
      as={inline ? "span" : "div"}
      className={`academic-node ${inline ? "inline-node" : "block-node"} ${props.selected ? "is-selected" : ""}`}
      contentEditable={false}
      data-academic-kind={data.kind}
    >
      <span
        className="academic-node-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <span className="academic-node-actions">
        <span
          data-drag-handle
          className="drag-academic"
          title="Arrastra para reordenar"
        >
          ⠿
        </span>
        <button type="button" onClick={edit}>
          Editar {KIND_LABELS[data.kind].toLowerCase()}
        </button>
        {!inline ? (
          <>
            <button
              type="button"
              aria-label={`Subir ${KIND_LABELS[data.kind].toLowerCase()}`}
              disabled={index <= 0}
              onClick={() => move(-1)}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Bajar ${KIND_LABELS[data.kind].toLowerCase()}`}
              disabled={!resolved || index >= resolved.parent.childCount - 1}
              onClick={() => move(1)}
            >
              ↓
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="danger-text"
          onClick={() => props.deleteNode()}
        >
          Eliminar {KIND_LABELS[data.kind].toLowerCase()}
        </button>
      </span>
    </NodeViewWrapper>
  );
}
/** Fórmula pegada: se valida igual que una escrita; si falla, queda como texto. */
function pastedFormula(el: HTMLElement, display: boolean) {
  const latex =
    el.getAttribute(
      display ? "data-memorias-latex-block" : "data-memorias-latex",
    ) ?? "";
  try {
    const data = validateAcademic({ kind: "formula", latex, display });
    academicHtml(data);
    return { data };
  } catch {
    return false;
  }
}
/** Imagen pegada dentro de un HTML: solo PNG, JPEG o WebP incrustados. */
function pastedImage(el: HTMLElement) {
  try {
    const data = validateAcademic({
      kind: "image",
      image: {
        name: "imagen-pegada.png",
        dataUrl: el.getAttribute("src") ?? "",
      },
      alt: (el.getAttribute("alt") ?? "").slice(0, 500),
      caption: "",
      widthPercent: 75,
      align: "center",
    });
    return { data };
  } catch {
    return false;
  }
}
const specsOf = (decorations: readonly unknown[]) =>
  JSON.stringify(
    decorations.map((d) => (d as { spec?: unknown }).spec ?? null),
  );
function academicNode(name: string, inline: boolean) {
  return Node.create<Options>({
    name,
    group: inline ? "inline" : "block",
    inline,
    atom: true,
    draggable: true,
    selectable: true,
    addOptions() {
      return { onEdit: () => {} };
    },
    addAttributes() {
      return { data: { default: null } };
    },
    parseHTML() {
      // Solo marcas que deja el limpiador de pegado; el resto no se interpreta.
      return inline
        ? [
            {
              tag: "span[data-memorias-latex]",
              getAttrs: (el) => pastedFormula(el, false),
            },
          ]
        : [
            {
              tag: "div[data-memorias-latex-block]",
              getAttrs: (el) => pastedFormula(el, true),
            },
            { tag: "img[data-memorias-image]", getAttrs: pastedImage },
          ];
    },
    renderHTML() {
      return [
        inline ? "span" : "div",
        { "data-academic-element": true },
        "Elemento académico",
      ];
    },
    addNodeView() {
      // Se vuelve a pintar también si solo cambian las decoraciones: colocación
      // con texto al lado y saltos de hoja entre filas de tabla.
      return ReactNodeViewRenderer(AcademicView, {
        update: ({
          oldNode,
          newNode,
          oldDecorations,
          newDecorations,
          updateProps,
        }) => {
          if (oldNode.type !== newNode.type) return false;
          if (
            oldNode !== newNode ||
            specsOf(oldDecorations) !== specsOf(newDecorations)
          )
            updateProps();
          return true;
        },
      });
    },
  });
}
export const AcademicBlock = academicNode("academicBlock", false);
export const InlineFormula = academicNode("inlineFormula", true);
