import StorageInfo, { savedLabel } from "./PagesNotice.js";
import ScholarlyPanel from "./ScholarlyPanel.js";
import { referenceContext } from "../scholarly/model.js";
import { ensureBlockIds } from "../editor/references.js";
import StylePanel from "./StylePanel.js";
import { resolveStyle, styleVariables } from "../templates/style.js";
import {
  useMemo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type { Editor } from "@tiptap/react";
import { plainText, validateProject, type Project } from "../domain/project.js";
import { DocumentSession } from "../persistence/session.js";
import { repository, storageError } from "../persistence/repository.js";
import { downloadBackup, downloadBlob, fileName } from "../transfer/backup.js";
import TextEditor, { type OutlineItem } from "./TextEditor.js";
import DesignPanel from "./DesignPanel.js";
import { getTemplate } from "../templates/catalog.js";
import CoverPanel from "./CoverPanel.js";
import { BibliographyBlock, CoverSheet, TocBlock } from "./SheetBlocks.js";
import { upsertReference } from "./EntryForm.js";
import { Icon } from "./Icons.js";
import { Modal } from "./Modal.js";
import { requestPdf } from "./pdf-client.js";
interface Props {
  initial: Project;
  onHome: () => Promise<void>;
  registerGuard: (guard: (() => Promise<void>) | null) => void;
}
export default function Workspace({ initial, onHome, registerGuard }: Props) {
  const [session] = useState(() => new DocumentSession(initial, repository));
  const project = useSyncExternalStore(
    session.subscribe,
    () => session.current,
  );
  const save = useSyncExternalStore(session.subscribe, () => session.state);
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [showCover, setShowCover] = useState(false);
  const [showDesign, setShowDesign] = useState(false);
  const [showStyle, setShowStyle] = useState(false);
  const [showScholarly, setShowScholarly] = useState(false);
  const [bibliographyOpen, setBibliographyOpen] = useState(false);
  const updateScholarly = (scholarly: Project["scholarly"]) =>
    session.update({ ...session.current, scholarly });
  // El índice en vivo necesita identificadores estables en los títulos.
  useEffect(() => {
    if (editor && project.scholarly.toc) ensureBlockIds(editor);
  }, [editor, project.scholarly.toc]);
  const references = useMemo(
    () => referenceContext(project.content, project.scholarly),
    [project.content, project.scholarly],
  );
  const [error, setError] = useState("");
  const [editorError, setEditorError] = useState("");
  const pdfAbort = useRef<AbortController | null>(null);
  useEffect(() => () => pdfAbort.current?.abort(), []);
  const [pdfProgress, setPdfProgress] = useState("Preparando el PDF…");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfInfo, setPdfInfo] = useState<{
    pages: number;
    limit: number | null;
  } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  useEffect(
    () => setPdfInfo(null),
    [
      project.content,
      project.presentation,
      project.scholarly,
      project.title,
      project.cover,
    ],
  );
  const editorErrorRef = useRef("");
  editorErrorRef.current = editorError;
  useEffect(() => {
    registerGuard(async () => {
      if (editorErrorRef.current) throw new Error(editorErrorRef.current);
      await session.flush();
    });
    return () => registerGuard(null);
  }, [registerGuard, session]);
  useEffect(() => {
    const before = (event: BeforeUnloadEvent) => {
      if (session.state.status !== "saved" || editorErrorRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const hidden = () => {
      if (document.visibilityState === "hidden")
        void session.flush().catch(() => {});
    };
    window.addEventListener("beforeunload", before);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("beforeunload", before);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [session]);
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );
  async function pdf(showPreview: boolean) {
    setError("");
    if (editorError) {
      setError(editorError);
      return;
    }
    const controller = new AbortController();
    pdfAbort.current = controller;
    setPdfProgress("Preparando el PDF…");
    setPdfBusy(true);
    try {
      await session.flush();
      const { blob, pages } = await requestPdf(
        session.current,
        setPdfProgress,
        controller.signal,
      );
      setPdfInfo({ pages, limit: session.current.scholarly.pageLimit });
      if (showPreview) {
        if (previewRef.current) URL.revokeObjectURL(previewRef.current);
        const url = URL.createObjectURL(blob);
        previewRef.current = url;
        setPreview(url);
      } else downloadBlob(blob, fileName(session.current.title, "pdf"));
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === "AbortError"
          ? "Generación cancelada. El documento sigue guardado."
          : e instanceof Error
            ? e.message
            : "No se ha podido preparar el PDF.",
      );
    } finally {
      setPdfBusy(false);
      pdfAbort.current = null;
    }
  }
  const words = plainText(project.content)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return (
    <div
      className={`workspace document-theme ${showCover || showDesign || showStyle || showScholarly ? "with-cover" : ""}`}
      data-template={project.presentation.templateId}
      data-table-style={resolveStyle(project.presentation).tableStyle}
      data-orientation={resolveStyle(project.presentation).orientation}
      style={styleVariables(project.presentation) as CSSProperties}
    >
      <header className="workspace-header">
        <button
          className="button back-button"
          aria-label="Mis documentos"
          onClick={() =>
            void onHome().catch(() =>
              setError(
                "No se puede salir hasta guardar los cambios. Descarga una copia o vuelve a intentar el guardado.",
              ),
            )
          }
        >
          <Icon name="arrow" />
          <span>Mis documentos</span>
        </button>
        <div className="document-heading">
          <label className="sr-only" htmlFor="document-title">
            Nombre del documento
          </label>
          <input
            id="document-title"
            maxLength={180}
            value={project.title}
            onChange={(e) => {
              if (e.target.value.trim())
                session.update({ ...session.current, title: e.target.value });
            }}
          />
          <div className="save-row">
            <span className={`save-state ${save.status}`} role="status">
              {save.status === "saved" ? (
                <>
                  <Icon name="check" size={13} />
                  {savedLabel}
                </>
              ) : save.status === "saving" ? (
                "Guardando…"
              ) : (
                "No se pudo guardar"
              )}
            </span>
            <StorageInfo />
          </div>
        </div>
        <div className="workspace-actions">
          <button
            className="button secondary copy-button"
            aria-label="Guardar copia"
            onClick={() => downloadBackup(session.current)}
          >
            <Icon name="save" />
            <span>Guardar copia</span>
          </button>
          <button
            className="button secondary preview-button"
            aria-label="Vista previa"
            disabled={pdfBusy}
            onClick={() => void pdf(true)}
          >
            <Icon name="eye" />
            <span>Vista previa</span>
          </button>
          <button
            className="button primary"
            aria-label={pdfBusy ? "Preparando el PDF" : "Exportar PDF"}
            disabled={pdfBusy}
            onClick={() => void pdf(false)}
          >
            <Icon name="download" />
            <span>{pdfBusy ? "Preparando…" : "Exportar PDF"}</span>
          </button>
        </div>
      </header>
      {pdfInfo && !preview ? (
        <p className="pdf-result" role="status">
          PDF generado: {pdfInfo.pages} páginas.
          {pdfInfo.limit !== null && pdfInfo.pages > pdfInfo.limit
            ? ` Supera el límite orientativo de ${pdfInfo.limit} páginas.`
            : ""}
        </p>
      ) : null}
      {error || editorError || save.status === "error" ? (
        <div className="workspace-notices">
          <div role="alert" className="notice error">
            {save.status === "error"
              ? storageError(save.error)
              : editorError || error}
            {save.status === "error" ? (
              <div className="notice-actions">
                <button
                  className="button secondary"
                  onClick={() => void session.retry().catch(() => {})}
                >
                  Reintentar guardado
                </button>
                <button
                  className="button secondary"
                  onClick={() => downloadBackup(session.current)}
                >
                  Descargar copia editable
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="workspace-body">
        <aside className="outline-panel">
          <span className="eyebrow">ESTRUCTURA</span>
          <h2>Tu documento</h2>
          <button
            className={`outline-cover ${showCover ? "active" : ""}`}
            aria-expanded={showCover}
            onClick={() => {
              setShowCover((v) => !v);
              setShowDesign(false);
              setShowStyle(false);
              setShowScholarly(false);
            }}
          >
            <Icon name="documents" />
            Portada
          </button>
          <div className="outline-divider" />
          <nav aria-label="Apartados del documento">
            {outline.length ? (
              outline.map((item) => (
                <button
                  key={item.id}
                  className={`outline-link level-${item.level}`}
                  onClick={() => {
                    editor
                      ?.chain()
                      .focus()
                      .setTextSelection(item.position + 1)
                      .run();
                    editor?.view.dom
                      .querySelector(`[data-block-id="${CSS.escape(item.id)}"]`)
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  {item.title}
                </button>
              ))
            ) : (
              <p className="outline-empty">
                Los títulos que añadas al texto aparecerán aquí.
              </p>
            )}
          </nav>
          <button
            className="text-button add-heading"
            onClick={() => {
              editor
                ?.chain()
                .focus("end")
                .insertContent([
                  {
                    type: "heading",
                    attrs: { level: 1 },
                    content: [{ type: "text", text: "Nuevo apartado" }],
                  },
                  { type: "paragraph" },
                ])
                .run();
            }}
          >
            <Icon name="plus" size={15} />
            Añadir apartado
          </button>
          <div className="outline-bottom">
            <span className="saved-dot" />
            Documento local
          </div>
        </aside>
        <main className="editor-main" aria-label="Editor académico">
          <div className="document-subbar">
            <span>
              <Icon name="documents" size={15} />
              {getTemplate(project.presentation.templateId).name}{" "}
              <span className="muted">/ Contenido</span>
            </span>
            <div className="document-design-actions">
              <button
                className={`text-button ${showScholarly ? "active" : ""}`}
                aria-expanded={showScholarly}
                onClick={() => {
                  if (editor) ensureBlockIds(editor);
                  setShowScholarly((v) => !v);
                  setShowCover(false);
                  setShowDesign(false);
                  setShowStyle(false);
                }}
              >
                <Icon name="book" size={16} />
                Bibliografía e índice
              </button>
              <button
                className={`text-button ${showStyle ? "active" : ""}`}
                aria-expanded={showStyle}
                onClick={() => {
                  setShowStyle((v) => !v);
                  setShowScholarly(false);
                  setShowDesign(false);
                  setShowCover(false);
                }}
              >
                <Icon name="palette" size={16} />
                Personalizar
              </button>
              <button
                className={`text-button ${showDesign ? "active" : ""}`}
                aria-expanded={showDesign}
                onClick={() => {
                  setShowDesign((v) => !v);
                  setShowStyle(false);
                  setShowScholarly(false);
                  setShowCover(false);
                }}
              >
                <Icon name="university" size={16} />
                <span>Universidad y diseño</span>
              </button>
              <button
                className={`text-button subbar-cover ${showCover ? "active" : ""}`}
                aria-expanded={showCover}
                onClick={() => {
                  setShowCover((v) => !v);
                  setShowDesign(false);
                  setShowStyle(false);
                  setShowScholarly(false);
                }}
              >
                <Icon name="documents" size={16} />
                Portada
              </button>
            </div>
          </div>
          <TextEditor
            content={initial.content}
            projectId={project.id}
            preparePaste={(content, references) => {
              const next = validateProject({
                ...session.current,
                content,
                scholarly: { ...session.current.scholarly, references },
              });
              return () => session.update(next);
            }}
            referenceContext={references}
            validateNext={(content) => {
              validateProject({ ...session.current, content });
            }}
            defaultAlignment={resolveStyle(project.presentation).alignment}
            onChange={(content) =>
              session.update({ ...session.current, content })
            }
            onOutline={setOutline}
            onReady={setEditor}
            onError={setEditorError}
            onSave={() => void session.flush().catch(() => {})}
            onCreateSource={(entry) =>
              updateScholarly({
                ...session.current.scholarly,
                references: upsertReference(
                  session.current.scholarly.references,
                  entry,
                ),
              })
            }
            onShowBlock={(block) => {
              if (editor) ensureBlockIds(editor);
              if (block === "bibliography") setBibliographyOpen(true);
              updateScholarly({
                ...session.current.scholarly,
                [block]: true,
              });
            }}
            before={
              <CoverSheet
                project={project}
                onChange={(next) => session.update(next)}
              />
            }
            top={
              <TocBlock
                context={references}
                onRemove={() =>
                  updateScholarly({ ...session.current.scholarly, toc: false })
                }
                onGo={(id) =>
                  editor?.view.dom
                    .querySelector(`[data-block-id="${CSS.escape(id)}"]`)
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              />
            }
            bottom={
              <BibliographyBlock
                settings={project.scholarly}
                context={references}
                open={bibliographyOpen}
                onChange={updateScholarly}
                onRemove={() => {
                  setBibliographyOpen(false);
                  updateScholarly({
                    ...session.current.scholarly,
                    bibliography: false,
                  });
                }}
              />
            }
          />
          <footer className="editor-status">
            <span>
              {words.toLocaleString("es-ES")}{" "}
              {words === 1 ? "palabra" : "palabras"}
            </span>
            <span>Guardado automático · A4</span>
            <span className="keyboard-hint">⌘ / Ctrl + S para guardar</span>
          </footer>
        </main>
        {showScholarly ? (
          <ScholarlyPanel
            value={project.scholarly}
            context={references}
            onChange={(scholarly) =>
              session.update({ ...session.current, scholarly })
            }
            onClose={() => setShowScholarly(false)}
            onCite={(id) => {
              editor
                ?.chain()
                .focus()
                .insertContent({
                  type: "citation",
                  attrs: {
                    id: crypto.randomUUID(),
                    referenceId: id,
                    locator: "",
                  },
                })
                .run();
            }}
          />
        ) : null}
        {showStyle ? (
          <StylePanel
            project={project}
            onChange={(next) => session.update(next)}
            onClose={() => setShowStyle(false)}
          />
        ) : null}
        {showDesign ? (
          <DesignPanel
            project={project}
            onChange={(next) => session.update(next)}
            onClose={() => setShowDesign(false)}
          />
        ) : null}
        {showCover ? (
          <CoverPanel
            project={project}
            onChange={(next) => session.update(next)}
            onClose={() => setShowCover(false)}
          />
        ) : null}
      </div>
      {pdfBusy ? (
        <Modal
          title="Preparando tu documento"
          onClose={() => pdfAbort.current?.abort()}
        >
          <div className="pdf-loading" role="status">
            <div className="spinner" />
            <p>{pdfProgress}</p>
            <small>Todo ocurre en este ordenador.</small>
          </div>
        </Modal>
      ) : null}
      {preview ? (
        <Modal
          title="Vista previa del PDF"
          wide
          onClose={() => setPreview(null)}
        >
          <p className="modal-description">
            Estas son las páginas reales de la exportación
            {pdfInfo ? ` (${pdfInfo.pages} páginas)` : ""}.
            {pdfInfo?.limit !== null && pdfInfo && pdfInfo.pages > pdfInfo.limit
              ? ` Supera el límite orientativo de ${pdfInfo.limit} páginas.`
              : ""}
          </p>
          <iframe
            title="Vista previa paginada"
            className="pdf-frame"
            src={preview}
          />
          <div className="modal-actions">
            <a
              className="button secondary"
              href={preview}
              target="_blank"
              rel="noreferrer"
            >
              Abrir PDF
            </a>
            <a
              className="button primary"
              href={preview}
              download={fileName(project.title, "pdf")}
            >
              Descargar PDF
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
