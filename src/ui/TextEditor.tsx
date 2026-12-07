import { closeHistory } from "@tiptap/pm/history";
import {
  CLIPBOARD_MIME,
  clipboardPayload,
  prepareClipboard,
  clipboardPlain,
} from "../editor/clipboard.js";
import { DOMSerializer, Slice } from "@tiptap/pm/model";
import { assertLogoDecodes, readLogo } from "../transfer/logo.js";
import { academicHtml } from "../academic/render.js";
import type { BibliographicEntry } from "../scholarly/model.js";
import {
  Citation,
  CrossReference,
  SectionNumbers,
  sectionKey,
  ensureBlockIds,
} from "../editor/references.js";
import ReferenceDialog from "./ReferenceDialog.js";
import { ScholarlyContext } from "./ScholarlyContext.js";
import type { ReferenceContext } from "../scholarly/model.js";
import AcademicDialog, { tablesIn } from "./AcademicDialog.js";
import { AcademicBlock, InlineFormula } from "../editor/academic.js";
import { pastedGrid } from "../academic/delimited.js";
import {
  newAcademic,
  validateAcademic,
  equalWidths,
  type AcademicData,
  type AcademicKind,
} from "../academic/data.js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import { AllSelection, Selection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  BackgroundColor,
  Color,
  FontSize,
  TextStyle,
} from "@tiptap/extension-text-style";
import {
  validateContent,
  safeLink,
  GENERIC_VALIDATION,
  type RichNode,
} from "../domain/project.js";
import {
  BlockIdentity,
  FigureFlow,
  PageBreak,
} from "../editor/extensions.js";
import {
  Pagination,
  repaginate,
  type PageMap,
} from "../editor/pagination.js";
import { textToLatex } from "../academic/unicode-latex.js";
import {
  cleanPastedHtml,
  hasMathLines,
  plainTextToHtml,
} from "../editor/paste.js";
import { Icon, type IconName } from "./Icons.js";
import { Modal } from "./Modal.js";
import { normalizeSearch } from "./menu.js";
import {
  SlashMenu,
  MentionMenu,
  closeSlashMenu,
  type SlashState,
} from "../editor/slash.js";
import { InlineMathInput } from "../editor/inline-math.js";
/** Opciones del menú Insertar, compartidas con el menú «/». */
const INSERT_ITEMS = [
  { id: "formula", label: "Fórmula", keywords: "ecuacion latex matematicas" },
  { id: "table", label: "Tabla", keywords: "datos filas columnas" },
  { id: "image", label: "Imagen", keywords: "figura foto" },
  { id: "chart", label: "Gráfica", keywords: "grafico diagrama datos" },
  {
    id: "citation",
    label: "Cita bibliográfica",
    keywords: "referencia fuente bibliografia",
  },
  {
    id: "crossReference",
    label: "Referencia cruzada",
    keywords: "enlace figura tabla apartado",
  },
  { id: "toc", label: "Índice", keywords: "indice contenidos tabla" },
  {
    id: "bibliography",
    label: "Bibliografía",
    keywords: "referencias fuentes final",
  },
] as const;
type InsertItem = (typeof INSERT_ITEMS)[number];
const INSERT_ICONS = {
  formula: "formula",
  table: "table",
  image: "image",
  chart: "chart",
  citation: "quote",
  crossReference: "crossReference",
  toc: "toc",
  bibliography: "book",
} as const satisfies Record<InsertItem["id"], IconName>;
const FONT_SIZES = [9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32];
const ALIGNS = [
  ["left", "Alinear a la izquierda", "alignLeft"],
  ["center", "Centrar", "alignCenter"],
  ["right", "Alinear a la derecha", "alignRight"],
  ["justify", "Justificar", "alignJustify"],
] as const;
type MenuKind = "slash" | "mention";
interface MenuItem {
  id: string;
  label: string;
  detail?: string;
  run: (from: number) => void;
}
/** Coloca el menú «/» bajo la barra sin salirse de la ventana. */
const slashPosition = (coords: { left: number; bottom: number }) => ({
  left: Math.max(8, Math.min(coords.left, window.innerWidth - 228)),
  top: coords.bottom + 4,
});
export interface OutlineItem {
  id: string;
  title: string;
  level: number;
  position: number;
}
interface Props {
  content: RichNode;
  projectId: string;
  preparePaste: (
    content: RichNode,
    references: BibliographicEntry[],
  ) => () => void;
  referenceContext: ReferenceContext;
  onChange: (content: RichNode) => void;
  validateNext: (content: RichNode) => void;
  onOutline: (items: OutlineItem[]) => void;
  /** Número aproximado de hojas de la vista por páginas. */
  onPages?: (pages: number) => void;
  /** Maquetación real del PDF; si llega, sus saltos mandan en la vista. */
  pageMap?: PageMap | null;
  onReady: (editor: Editor | null) => void;
  onError: (error: string) => void;
  onSave: () => void;
  defaultAlignment: "left" | "justify";
  /** Añade una fuente nueva a la bibliografía; puede lanzar su motivo. */
  onCreateSource: (entry: BibliographicEntry) => void;
  /** Activa el índice o la bibliografía del documento. */
  onShowBlock: (block: "toc" | "bibliography") => void;
  /** Bloques de la hoja: portada antes del contenido, índice y bibliografía. */
  before?: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
}
export default function TextEditor({
  content,
  projectId,
  preparePaste,
  referenceContext,
  validateNext,
  onChange,
  onOutline,
  onPages,
  pageMap = null,
  onReady,
  onError,
  onSave,
  defaultAlignment,
  onCreateSource,
  onShowBlock,
  before,
  top,
  bottom,
}: Props) {
  const pageMapRef = useRef<PageMap | null>(pageMap);
  pageMapRef.current = pageMap;
  const callbacks = useRef({
    onChange,
    onOutline,
    onPages,
    onReady,
    onError,
    onSave,
    projectId,
    referenceContext,
    preparePaste,
    validateNext,
  });
  callbacks.current = {
    onChange,
    onOutline,
    onPages,
    onReady,
    onError,
    onSave,
    projectId,
    referenceContext,
    preparePaste,
    validateNext,
  };
  const [pasteError, setPasteError] = useState("");
  const suppressPasteUpdate = useRef(false);
  const [academic, setAcademic] = useState<{
    kind: AcademicKind;
    data?: AcademicData;
    pos?: number;
    id?: string | null;
    from?: number;
    to?: number;
  } | null>(null);
  const [reference, setReference] = useState<{
    type: "citation" | "crossReference";
    node?: RichNode;
    pos?: number;
    from?: number;
    to?: number;
    createTitle?: string;
  } | null>(null);
  const [slash, setSlash] = useState<
    (SlashState & { kind: MenuKind; left: number; top: number }) | null
  >(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const slashKeys = useRef<(event: KeyboardEvent) => boolean>(() => false);
  const slashQuery = useRef<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [linkError, setLinkError] = useState("");
  function outline(editor: Editor) {
    const items: OutlineItem[] = [];
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === "heading")
        items.push({
          id: String(node.attrs.id ?? pos),
          title: node.textContent || "Apartado sin título",
          level: Number(node.attrs.level),
          position: pos,
        });
    });
    callbacks.current.onOutline(items);
  }
  function copySelection(
    view: import("@tiptap/pm/view").EditorView,
    event: ClipboardEvent,
    operation: "copy" | "cut",
  ) {
    if (view.state.selection.empty || !event.clipboardData) return false;
    try {
      const slice = view.state.selection.content(),
        context = callbacks.current.referenceContext;
      const source = clipboardPayload(
        slice.toJSON() as import("../editor/clipboard.js").ClipboardPayload["slice"],
        callbacks.current.projectId,
        operation,
        context,
      );
      const base = DOMSerializer.fromSchema(view.state.schema);
      const academic = (node: import("@tiptap/pm/model").Node) => {
        const element = document.createElement(node.isInline ? "span" : "div");
        element.innerHTML = academicHtml(
          node.attrs.data as AcademicData,
          context.byId.get(String(node.attrs.id))?.prefix ?? "",
        );
        return element;
      };
      const serializer = new DOMSerializer(
        {
          ...base.nodes,
          academicBlock: academic,
          inlineFormula: academic,
          citation: (node) => [
            "span",
            {},
            clipboardPlain([node.toJSON() as RichNode], context),
          ],
          crossReference: (node) => [
            "span",
            {},
            clipboardPlain([node.toJSON() as RichNode], context),
          ],
        },
        base.marks,
      );
      const html = document.createElement("div");
      html.append(serializer.serializeFragment(slice.content));
      event.clipboardData.setData(CLIPBOARD_MIME, source);
      event.clipboardData.setData("text/html", html.innerHTML);
      event.clipboardData.setData(
        "text/plain",
        clipboardPlain(slice.content.toJSON() as RichNode[], context),
      );
      event.preventDefault();
      if (operation === "cut")
        view.dispatch(view.state.tr.deleteSelection().scrollIntoView());
      setPasteError("");
    } catch (error) {
      event.preventDefault();
      setPasteError(
        error instanceof Error
          ? error.message
          : "No se ha podido copiar. El contenido sigue en el documento.",
      );
    }
    return true;
  }
  async function pasteSelection(
    view: import("@tiptap/pm/view").EditorView,
    source: string,
  ) {
    const before = view.state.doc;
    const selection = view.state.selection;
    const originalReferences = JSON.stringify(
      callbacks.current.referenceContext.settings.references,
    );
    try {
      const occupied = new Set<string>();
      before.descendants((node) => {
        if (typeof node.attrs.id === "string") occupied.add(node.attrs.id);
      });
      const prepared = prepareClipboard(
        source,
        callbacks.current.projectId,
        callbacks.current.referenceContext.settings.references,
        occupied,
      );
      const slice = Slice.fromJSON(view.state.schema, prepared.slice);
      const data: AcademicData[] = [];
      slice.content.descendants((node) => {
        if (node.attrs.data) data.push(node.attrs.data as AcademicData);
      });
      for (const value of data) {
        if (value.kind === "image") await assertLogoDecodes(value.image);
        academicHtml(value);
      }
      if (view.isDestroyed) return;
      if (
        view.state.doc !== before ||
        !view.state.selection.eq(selection) ||
        JSON.stringify(
          callbacks.current.referenceContext.settings.references,
        ) !== originalReferences
      )
        throw Error(
          "El documento cambió mientras se preparaba el pegado. Vuelve a pegar para conservar la nueva edición.",
        );
      const tr = view.state.tr.replaceSelection(slice),
        seen = new Set<string>();
      tr.doc.descendants((node, pos) => {
        if (!Object.hasOwn(node.attrs, "id")) return;
        const id: unknown = node.attrs.id;
        if (typeof id !== "string" || seen.has(id)) {
          const next = crypto.randomUUID();
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, id: next });
          seen.add(next);
        } else seen.add(id);
      });
      const content = validateContent(tr.doc.toJSON());
      const commit = callbacks.current.preparePaste(
        content,
        prepared.references,
      );
      suppressPasteUpdate.current = true;
      try {
        view.dispatch(
          closeHistory(tr)
            .setMeta("paste", true)
            .setMeta("uiEvent", "paste")
            .scrollIntoView(),
        );
        view.dispatch(closeHistory(view.state.tr));
      } finally {
        suppressPasteUpdate.current = false;
      }
      commit();
      setPasteError("");
    } catch (error) {
      setPasteError(
        error instanceof Error
          ? error.message
          : "No se ha podido pegar. El documento anterior se conserva.",
      );
    }
  }
  /** Inserta imágenes pegadas o soltadas con el mismo guardado que el diálogo. */
  async function insertImages(
    view: import("@tiptap/pm/view").EditorView,
    files: File[],
    at: number,
  ) {
    const before = view.state.doc;
    try {
      const nodes = [];
      for (const file of files.slice(0, 10)) {
        const data = validateAcademic({
          kind: "image",
          image: await readLogo(file),
          alt: "",
          caption: "",
          widthPercent: 75,
          align: "center",
        });
        academicHtml(data);
        nodes.push(
          view.state.schema.nodes.academicBlock!.create({
            id: crypto.randomUUID(),
            data,
          }),
        );
      }
      if (view.isDestroyed || !nodes.length) return;
      // Si el documento cambió mientras se leía la imagen, usa el cursor actual.
      let pos = view.state.doc === before ? at : view.state.selection.from;
      let tr = view.state.tr;
      for (const node of nodes) {
        tr = tr.replaceRangeWith(pos, pos, node);
        pos = tr.mapping.map(pos);
      }
      callbacks.current.validateNext(validateContent(tr.doc.toJSON()));
      view.dispatch(tr.scrollIntoView());
      setPasteError("");
    } catch (error) {
      setPasteError(
        error instanceof Error
          ? error.message
          : "No se ha podido insertar la imagen. El documento se conserva.",
      );
    }
  }
  const imageFiles = (data: DataTransfer | null | undefined) =>
    Array.from(data?.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          isAllowedUri: (href) => safeLink(href),
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
        defaultAlignment: null,
      }),
      Placeholder.configure({ placeholder: "Empieza a escribir aquí…" }),
      TextStyle,
      Color,
      BackgroundColor,
      FontSize,
      BlockIdentity,
      FigureFlow,
      PageBreak,
      Pagination.configure({
        onPages: (pages) => callbacks.current.onPages?.(pages),
        pageMap: () => pageMapRef.current,
      }),
      Citation.configure({
        onEdit: (pos, node) => setReference({ type: "citation", pos, node }),
      }),
      CrossReference.configure({
        onEdit: (pos, node) =>
          setReference({ type: "crossReference", pos, node }),
      }),
      SectionNumbers,
      ...(["slash", "mention"] as const).map((kind) =>
        (kind === "slash" ? SlashMenu : MentionMenu).configure({
          onState: (value, view) => {
            const coords = value && view ? view.coordsAtPos(value.from) : null;
            if (!value || !coords) {
              if (slashQuery.current?.startsWith(kind)) {
                slashQuery.current = null;
                setSlash((previous) =>
                  previous?.kind === kind ? null : previous,
                );
              }
              return;
            }
            const key = `${kind}:${value.query}`;
            if (slashQuery.current !== key) setSlashIndex(0);
            slashQuery.current = key;
            const next = { ...value, kind, ...slashPosition(coords) };
            // Sin cambios no hay nuevo estado: evita bucles de renderizado.
            setSlash((previous) =>
              previous &&
              (Object.keys(next) as (keyof typeof next)[]).every(
                (k) => previous[k] === next[k],
              )
                ? previous
                : next,
            );
          },
          onKeyDown: (event) => slashKeys.current(event),
        }),
      ),
      InlineMathInput,
      AcademicBlock.configure({
        onEdit: (pos, data, id) =>
          setAcademic({ kind: data.kind, data, pos, id }),
      }),
      InlineFormula.configure({
        onEdit: (pos, data, id) =>
          setAcademic({ kind: data.kind, data, pos, id }),
      }),
    ],
    content,
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: {
        class: "academic-editor document-body",
        "aria-label": "Contenido del documento",
        role: "textbox",
        "aria-multiline": "true",
        spellcheck: "true",
      },
      transformPastedHTML: cleanPastedHtml,
      handleDOMEvents: {
        copy: (view, event) => copySelection(view, event, "copy"),
        cut: (view, event) => copySelection(view, event, "cut"),
      },
      handleKeyDown: (view, event) => {
        // Collapse the model selection explicitly: browser-only movement after
        // AllSelection can otherwise leave the next command targeting all text.
        if (
          view.state.selection instanceof AllSelection &&
          !event.shiftKey &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          (event.key === "ArrowRight" || event.key === "ArrowLeft")
        ) {
          event.preventDefault();
          const selection =
            event.key === "ArrowRight"
              ? Selection.atEnd(view.state.doc)
              : Selection.atStart(view.state.doc);
          view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
          return true;
        }
        if (
          (event.metaKey || event.ctrlKey) &&
          event.key.toLowerCase() === "s"
        ) {
          event.preventDefault();
          callbacks.current.onSave();
          return true;
        }
        return false;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = imageFiles(event.dataTransfer);
        if (!files.length) return false;
        event.preventDefault();
        const pos =
          view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ??
          view.state.selection.from;
        void insertImages(view, files, pos);
        return true;
      },
      handlePaste: (_view, event) => {
        const internal = event.clipboardData?.getData(CLIPBOARD_MIME);
        if (internal) {
          event.preventDefault();
          void pasteSelection(_view, internal);
          return true;
        }
        // Solo imágenes sin texto: el pegado de texto sigue su camino normal.
        const pastedImages = imageFiles(event.clipboardData);
        if (
          pastedImages.length &&
          !event.clipboardData?.getData("text/plain").trim()
        ) {
          event.preventDefault();
          void insertImages(_view, pastedImages, _view.state.selection.from);
          return true;
        }
        if (
          (event.clipboardData?.getData("text/plain").length ?? 0) > 300_000 ||
          (event.clipboardData?.getData("text/html").length ?? 0) > 2_000_000
        ) {
          callbacks.current.onError(
            "El contenido pegado es demasiado grande. Pégalo en fragmentos más pequeños.",
          );
          return true;
        }
        // Texto plano con líneas de matemáticas: se pega como HTML para que
        // esas líneas pasen a fórmulas en línea.
        const plain = event.clipboardData?.getData("text/plain") ?? "";
        if (
          plain &&
          !event.clipboardData?.getData("text/html") &&
          !plain.includes("\t") &&
          hasMathLines(plain)
        ) {
          event.preventDefault();
          _view.pasteHTML(plainTextToHtml(plain));
          return true;
        }
        try {
          const cells = pastedGrid(
            event.clipboardData?.getData("text/plain") ?? "",
            event.clipboardData?.getData("text/html") ?? "",
          );
          if (cells) {
            event.preventDefault();
            const base = newAcademic("table");
            if (base.kind === "table")
              setAcademic({
                kind: "table",
                data: {
                  ...base,
                  cells,
                  widths: equalWidths(cells[0]!.length),
                  aligns: cells[0]!.map(() => "left"),
                },
                from: _view.state.selection.from,
                to: _view.state.selection.to,
              });
            return true;
          }
        } catch (e) {
          callbacks.current.onError(
            e instanceof Error
              ? e.message
              : "No se han podido pegar los datos.",
          );
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: updated }) => {
      try {
        const nextContent = validateContent(updated.getJSON());
        if (!suppressPasteUpdate.current)
          callbacks.current.onChange(nextContent);
        callbacks.current.onError("");
        outline(updated);
      } catch (e) {
        const reason =
          e instanceof Error && e.message !== GENERIC_VALIDATION
            ? e.message
            : "contiene algo que la aplicación no admite.";
        callbacks.current.onError(
          `El último cambio no se ha guardado: ${reason} Deshazlo (Ctrl/⌘ + Z) o corrígelo; lo anterior sigue guardado.`,
        );
      }
    },
  });
  useEffect(() => {
    if (!editor) return;
    outline(editor);
    callbacks.current.onReady(editor);
    return () => callbacks.current.onReady(null);
  }, [editor]);
  useEffect(() => {
    if (editor)
      editor.view.dispatch(
        editor.state.tr.setMeta(sectionKey, referenceContext),
      );
  }, [editor, referenceContext]);
  useEffect(() => {
    if (editor && !editor.isDestroyed) repaginate(editor.view);
  }, [editor, pageMap]);
  // Último color elegido, como en un procesador de textos.
  const [inkColor, setInkColor] = useState("#c62828");
  const [markColor, setMarkColor] = useState("#fff176");
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      strike: e?.isActive("strike") ?? false,
      selectionEmpty: e?.state.selection.empty ?? true,
      inlineCode: e?.isActive("code") ?? false,
      color: (e?.getAttributes("textStyle").color as string | undefined) ?? "",
      background:
        (e?.getAttributes("textStyle").backgroundColor as string | undefined) ??
        "",
      fontSize:
        (e?.getAttributes("textStyle").fontSize as string | undefined) ?? "",
      quote: e?.isActive("blockquote") ?? false,
      code: e?.isActive("codeBlock") ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      heading: e?.isActive("heading", { level: 1 })
        ? "1"
        : e?.isActive("heading", { level: 2 })
          ? "2"
          : e?.isActive("heading", { level: 3 })
            ? "3"
            : "0",
      align: e?.isActive({ textAlign: "left" })
        ? "left"
        : e?.isActive({ textAlign: "center" })
          ? "center"
          : e?.isActive({ textAlign: "right" })
            ? "right"
            : e?.isActive({ textAlign: "justify" })
              ? "justify"
              : defaultAlignment,
      undo: e?.can().undo() ?? false,
      redo: e?.can().redo() ?? false,
    }),
  });
  useEffect(() => {
    if (!editor || !slash) return;
    const reposition = () => {
      const coords = editor.view.coordsAtPos(slash.from);
      setSlash((previous) =>
        previous ? { ...previous, ...slashPosition(coords) } : previous,
      );
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [editor, slash?.from]);
  const needle = normalizeSearch(slash?.query.trim() ?? "");
  const slashItems: MenuItem[] = !slash
    ? []
    : slash.kind === "slash"
      ? INSERT_ITEMS.filter((item) =>
          normalizeSearch(`${item.label} ${item.keywords}`).includes(needle),
        ).map((item) => ({
          id: item.id,
          label: item.label,
          run: (from: number) => runInsert(item, from, from),
        }))
      : [
          ...referenceContext.settings.references
            .map((r, i) => ({ r, i }))
            .filter(({ r }) =>
              normalizeSearch(`${r.author} ${r.title} ${r.year}`).includes(
                needle,
              ),
            )
            .slice(0, 8)
            .map(({ r, i }) => ({
              id: r.id,
              label: `[${i + 1}] ${r.title}`,
              detail: [r.author, r.year].filter(Boolean).join(" · "),
              run: (from: number) => {
                editor
                  ?.chain()
                  .focus()
                  .insertContentAt(from, {
                    type: "citation",
                    attrs: {
                      id: crypto.randomUUID(),
                      referenceId: r.id,
                      locator: "",
                    },
                  })
                  .run();
              },
            })),
          {
            id: "new-source",
            label: slash.query.trim()
              ? `+ Nueva fuente «${slash.query.trim()}»`
              : "+ Nueva fuente",
            run: (from: number) =>
              setReference({
                type: "citation",
                from,
                to: from,
                createTitle: slash.query.trim(),
              }),
          },
        ];
  const slashActive = slash ? slashItems[slashIndex] : undefined;
  if (!editor || !state) return <p role="status">Preparando la hoja…</p>;
  function runInsert(item: InsertItem, from: number, to: number) {
    if (!editor) return;
    if (item.id === "toc" || item.id === "bibliography") {
      onShowBlock(item.id);
      return;
    }
    if (item.id === "citation" || item.id === "crossReference") {
      ensureBlockIds(editor);
      setReference({ type: item.id, from, to });
    } else if (item.id === "formula" && from < to) {
      // Texto seleccionado («x² ≤ 2/3»): se abre ya convertido a fórmula.
      const text = editor.state.doc.textBetween(from, to, " ", " ");
      setAcademic({
        kind: "formula",
        data: { kind: "formula", latex: textToLatex(text), display: false },
        from,
        to,
      });
    } else setAcademic({ kind: item.id, from, to });
  }
  function chooseSlash(item: MenuItem) {
    if (!editor || !slash) return;
    const { from, to } = slash;
    editor.chain().focus().deleteRange({ from, to }).run();
    item.run(from);
  }
  slashKeys.current = (event) => {
    const count = slashItems.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!count) return true;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setSlashIndex((slashIndex + step + count) % count);
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      if (slashActive && !event.shiftKey) {
        chooseSlash(slashActive);
        return true;
      }
      if (event.key === "Enter") closeSlashMenu(editor.view);
    }
    return false;
  };
  function link() {
    setUrl(String(editor!.getAttributes("link").href ?? ""));
    setLinkError("");
    setLinkOpen(true);
  }
  return (
    <ScholarlyContext.Provider value={referenceContext}>
      {pasteError ? (
        <div role="alert" className="notice error clipboard-notice">
          {pasteError}
          <button
            type="button"
            className="text-button"
            onClick={() => setPasteError("")}
          >
            Cerrar aviso
          </button>
        </div>
      ) : null}
      {reference ? (
        <ReferenceDialog
          type={reference.type}
          context={referenceContext}
          {...(reference.node ? { initial: reference.node } : {})}
          {...(reference.createTitle !== undefined
            ? { createTitle: reference.createTitle }
            : {})}
          onCreateSource={onCreateSource}
          onClose={() => setReference(null)}
          onSave={(values) => {
            let tr = editor.state.tr;
            if (reference.pos !== undefined) {
              const node = tr.doc.nodeAt(reference.pos);
              if (
                !node ||
                node.type.name !== reference.type ||
                node.attrs.id !== reference.node?.attrs?.id
              )
                throw Error("La referencia cambió. Vuelve a abrirla.");
              tr = tr.setNodeMarkup(reference.pos, undefined, {
                ...node.attrs,
                ...values,
              });
            } else
              tr = tr.replaceRangeWith(
                reference.from ?? tr.selection.from,
                reference.to ?? tr.selection.to,
                editor.schema.nodes[reference.type]!.create({
                  id: crypto.randomUUID(),
                  ...values,
                }),
              );
            validateNext(validateContent(tr.doc.toJSON()));
            editor.view.dispatch(tr);
            setReference(null);
            editor.commands.focus();
          }}
        />
      ) : null}
      {academic ? (
        <AcademicDialog
          kind={academic.kind}
          editing={academic.pos !== undefined}
          {...(academic.data ? { initial: academic.data } : {})}
          tables={tablesIn(editor.getJSON() as RichNode)}
          onClose={() => {
            setAcademic(null);
            callbacks.current.onError("");
          }}
          onSave={(data) => {
            const type =
              data.kind === "formula" && !data.display
                ? "inlineFormula"
                : "academicBlock";
            const attrs = { id: academic.id ?? crypto.randomUUID(), data };
            let tr = editor.state.tr;
            if (academic.pos !== undefined) {
              const node = tr.doc.nodeAt(academic.pos);
              if (!node || node.attrs.id !== academic.id)
                throw Error(
                  "El elemento cambió. Cierra y vuelve a abrir su editor.",
                );
              if (type === node.type.name)
                tr = tr.setNodeMarkup(academic.pos, undefined, attrs);
              else {
                const replacement = editor.schema.nodes[type]!.create(attrs);
                tr = tr.replaceRangeWith(
                  academic.pos,
                  academic.pos + node.nodeSize,
                  replacement,
                );
              }
            } else {
              const from = academic.from ?? editor.state.selection.from,
                to = academic.to ?? editor.state.selection.to;
              tr = tr.replaceRangeWith(
                from,
                to,
                editor.schema.nodes[type]!.create(attrs),
              );
            }
            validateNext(validateContent(tr.doc.toJSON()));
            editor.view.dispatch(tr);
            editor.commands.focus();
            setAcademic(null);
          }}
        />
      ) : null}
      <div
        className="editor-toolbar"
        role="toolbar"
        aria-label="Formato de texto"
      >
        <div className="tool-group">
          <button
            className="tool"
            title="Deshacer"
            aria-label="Deshacer"
            disabled={!state.undo}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Icon name="undo" />
          </button>
          <button
            className="tool"
            title="Rehacer"
            aria-label="Rehacer"
            disabled={!state.redo}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Icon name="redo" />
          </button>
        </div>
        <div className="tool-group">
          <select
            aria-label="Estilo de párrafo"
            className="format-select"
            value={state.heading}
            onChange={(e) => {
              const level = Number(e.target.value);
              if (level)
                editor
                  .chain()
                  .focus()
                  .setHeading({ level: level as 1 | 2 | 3 })
                  .run();
              else editor.chain().focus().setParagraph().run();
            }}
          >
            <option value="0">Texto normal</option>
            <option value="1">Título 1</option>
            <option value="2">Título 2</option>
            <option value="3">Título 3</option>
          </select>
        </div>
        <div className="tool-group">
          <button
            className="tool text-tool"
            title="Negrita"
            aria-label="Negrita"
            aria-pressed={state.bold}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <b>N</b>
          </button>
          <button
            className="tool text-tool"
            title="Cursiva"
            aria-label="Cursiva"
            aria-pressed={state.italic}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <i>C</i>
          </button>
          <button
            className="tool text-tool"
            title="Subrayado"
            aria-label="Subrayado"
            aria-pressed={state.underline}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <u>S</u>
          </button>
        </div>
        <div className="tool-group" role="group" aria-label="Letra">
          <select
            aria-label="Tamaño de letra"
            title="Tamaño de letra"
            className="size-select"
            value={state.fontSize}
            onChange={(e) =>
              e.target.value
                ? editor.chain().focus().setFontSize(e.target.value).run()
                : editor.chain().focus().unsetFontSize().run()
            }
          >
            <option value="">Tamaño</option>
            {FONT_SIZES.map((size) => (
              <option key={size} value={`${size}pt`}>
                {size} pt
              </option>
            ))}
          </select>
          <span className="split-tool">
            <button
              className="tool"
              title="Color de letra"
              aria-label="Color de letra"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().setColor(inkColor).run()}
            >
              <span className="color-tool-glyph" aria-hidden="true">
                A
                <span style={{ background: inkColor }} />
              </span>
            </button>
            <label className="split-picker" title="Elegir color de letra">
              <Icon name="chevron" size={12} />
              <input
                type="color"
                aria-label="Elegir color de letra"
                value={inkColor}
                onChange={(e) => {
                  setInkColor(e.target.value);
                  editor.chain().focus().setColor(e.target.value).run();
                }}
              />
            </label>
          </span>
          <span className="split-tool">
            <button
              className="tool"
              title="Resaltar"
              aria-label="Resaltar"
              aria-pressed={Boolean(state.background)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                state.background
                  ? editor.chain().focus().unsetBackgroundColor().run()
                  : editor.chain().focus().setBackgroundColor(markColor).run()
              }
            >
              <span className="color-tool-glyph" aria-hidden="true">
                <Icon name="highlight" size={16} />
                <span style={{ background: markColor }} />
              </span>
            </button>
            <label className="split-picker" title="Elegir color de resaltado">
              <Icon name="chevron" size={12} />
              <input
                type="color"
                aria-label="Elegir color de resaltado"
                value={markColor}
                onChange={(e) => {
                  setMarkColor(e.target.value);
                  editor
                    .chain()
                    .focus()
                    .setBackgroundColor(e.target.value)
                    .run();
                }}
              />
            </label>
          </span>
          <button
            className="tool"
            title="Quitar formato (negrita, cursiva, código, color…)"
            aria-label="Quitar formato"
            disabled={state.selectionEmpty}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              // Conserva los enlaces: no son formato, sino contenido.
              editor
                .chain()
                .focus()
                .unsetMark("bold")
                .unsetMark("italic")
                .unsetMark("underline")
                .unsetMark("strike")
                .unsetMark("code")
                .unsetMark("textStyle")
                .run()
            }
          >
            <Icon name="eraser" />
          </button>
        </div>
        <div className="tool-group">
          <button
            className="tool"
            title="Tachado"
            aria-label="Tachado"
            aria-pressed={state.strike}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Icon name="strike" />
          </button>
          <button
            className="tool"
            title="Código en línea (⌘E)"
            aria-label="Código en línea"
            aria-pressed={state.inlineCode}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().toggleCode().run()}
          >
            <Icon name="inlineCode" />
          </button>
          <button
            className="tool"
            title="Cita textual"
            aria-label="Cita textual"
            aria-pressed={state.quote}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Icon name="quote" />
          </button>
          <button
            className="tool"
            title="Bloque de código"
            aria-label="Bloque de código"
            aria-pressed={state.code}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          >
            <Icon name="code" />
          </button>
          <button
            className="tool"
            title="Añadir o editar enlace"
            aria-label="Añadir o editar enlace"
            onClick={link}
          >
            <Icon name="link" />
          </button>
        </div>
        <div className="tool-group">
          <button
            className="tool"
            title="Lista con viñetas"
            aria-label="Lista con viñetas"
            aria-pressed={state.bullet}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <Icon name="list" />
          </button>
          <button
            className="tool text-tool"
            title="Lista numerada"
            aria-label="Lista numerada"
            aria-pressed={state.ordered}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            1.
          </button>
        </div>
        <div
          className="tool-group"
          role="group"
          aria-label="Alineación del texto"
        >
          {ALIGNS.map(([value, label, icon]) => (
            <button
              key={value}
              className="tool"
              title={label}
              aria-label={label}
              aria-pressed={state.align === value}
              onClick={() => editor.chain().focus().setTextAlign(value).run()}
            >
              <Icon name={icon} />
            </button>
          ))}
        </div>
      </div>
      <div
        className="editor-toolbar insert-bar"
        role="toolbar"
        aria-label="Insertar en el documento"
      >
        <span className="insert-bar-label" aria-hidden="true">
          Insertar
        </span>
        {INSERT_ITEMS.map((item) => (
          <button
            key={item.id}
            className="insert-tool"
            onClick={() =>
              runInsert(
                item,
                editor.state.selection.from,
                editor.state.selection.to,
              )
            }
          >
            <Icon name={INSERT_ICONS[item.id]} size={16} />
            {item.label}
          </button>
        ))}
        <button
          className="insert-tool"
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent([{ type: "pageBreak" }, { type: "paragraph" }])
              .run()
          }
        >
          <Icon name="pageBreak" size={16} />
          Salto de página
        </button>
      </div>
      {slash ? (
        <div
          id="slash-menu"
          className="slash-menu"
          role="listbox"
          aria-label={
            slash.kind === "slash" ? "Insertar elemento" : "Citar una fuente"
          }
          style={{ left: slash.left, top: slash.top }}
        >
          {slashItems.length ? (
            slashItems.map((item, i) => (
              <div
                key={item.id}
                id={`slash-${item.id}`}
                role="option"
                aria-selected={i === slashIndex}
                className={i === slashIndex ? "active" : undefined}
                onMouseDown={(e) => {
                  e.preventDefault();
                  chooseSlash(item);
                }}
                onMouseEnter={() => setSlashIndex(i)}
              >
                {item.label}
                {item.detail ? <small>{item.detail}</small> : null}
              </div>
            ))
          ) : (
            <p className="slash-empty">Sin resultados</p>
          )}
          {/* No se tocan atributos del editor: ProseMirror releería el documento. */}
          <span className="sr-only" role="status">
            {slashActive
              ? `${slashActive.label}. ${slashIndex + 1} de ${slashItems.length}`
              : "Sin resultados"}
          </span>
        </div>
      ) : null}
      <div className="writing-scroll">
        {before}
        <div className="page-label">
          CONTENIDO <span>· Vista de escritura continua</span>
        </div>
        {/* Hojas propias del bloque superior (el índice puede ocupar varias). */}
        {top}
        <div className="writing-paper paged">
          <EditorContent editor={editor} />
        </div>
        {bottom ? (
          <div className="writing-paper sheet-page">{bottom}</div>
        ) : null}
        <p className="writing-hint">
          Usa títulos para organizar tus apartados. La vista previa muestra las
          páginas del PDF.
        </p>
      </div>
      {linkOpen ? (
        <Modal title="Enlace" onClose={() => setLinkOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!safeLink(url)) {
                setLinkError(
                  "Introduce una dirección que empiece por https://, http:// o mailto:.",
                );
                return;
              }
              editor
                .chain()
                .focus()
                .extendMarkRange("link")
                .setLink({ href: url })
                .run();
              setLinkOpen(false);
            }}
          >
            <p className="modal-description">
              Selecciona el texto al que quieres añadir una dirección.
            </p>
            <label className="field">
              Dirección del enlace
              <input
                autoFocus
                value={url}
                maxLength={2048}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://…"
              />
            </label>
            {linkError ? (
              <p role="alert" className="notice error">
                {linkError}
              </p>
            ) : null}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .unsetLink()
                    .run();
                  setLinkOpen(false);
                }}
              >
                Quitar enlace
              </button>
              <button className="button primary">Guardar enlace</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </ScholarlyContext.Provider>
  );
}
