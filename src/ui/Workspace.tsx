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
import { BibliographyBlock, CoverSheet, TocBlock } from "./SheetBlocks.js";
import { upsertReference } from "./EntryForm.js";
import { Icon } from "./Icons.js";
import { Modal } from "./Modal.js";
import HistoryDialog from "./HistoryDialog.js";
import { requestPdf } from "./pdf-client.js";
import { isStaticSite } from "./deployment.js";
import { createLayoutClient } from "../browser-pdf/layout-client.js";
import type { PageMap } from "../editor/pagination.js";
type SettingsTab = "design" | "style" | "scholarly";
const SETTINGS_TABS: [SettingsTab, string][] = [
  ["design", "Universidad"],
  ["style", "Estilo"],
  ["scholarly", "Referencias"],
];
/** Lleva a la vista un bloque de la hoja sin mover el cursor del texto. */
const reveal = (selector: string) =>
  document
    .querySelector(selector)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
  const [historyOpen, setHistoryOpen] = useState(false);
  // Al restaurar una versión, el editor se vuelve a montar con su contenido.
  const [seed, setSeed] = useState({ key: 0, content: initial.content });
  async function restoreVersion(key: number) {
    await session.flush();
    const version = await repository.version(key);
    await repository.snapshot(session.current, "restore");
    const restored: Project = {
      ...version.project,
      id: session.current.id,
      createdAt: session.current.createdAt,
      revision: session.current.revision,
      deletedAt: null,
    };
    session.update(restored);
    await session.flush();
    setSeed((s) => ({ key: s.key + 1, content: restored.content }));
    setHistoryOpen(false);
  }
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [contentPages, setContentPages] = useState(1);
  const [tocPages, setTocPages] = useState(1);
  const [pageMap, setPageMap] = useState<PageMap | null>(null);
  // En la web, los saltos de la vista salen de la maquetación real del PDF.
  const layoutClient = useRef<ReturnType<typeof createLayoutClient> | null>(
    null,
  );
  useEffect(() => {
    if (!isStaticSite) return;
    let active = true;
    const timer = setTimeout(() => {
      layoutClient.current ??= createLayoutClient();
      void layoutClient.current.layout(session.current).then((map) => {
        if (active && map) setPageMap(map);
      });
    }, 900);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    session,
    project.content,
    project.presentation,
    project.cover,
    project.scholarly,
  ]);
  useEffect(() => () => layoutClient.current?.dispose(), []);
  const [editor, setEditor] = useState<Editor | null>(null);
  // Un único panel de ajustes con pestañas en lugar de cuatro ventanas.
  const [panel, setPanel] = useState<SettingsTab | null>(null);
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
  const showBibliography =
    project.scholarly.bibliography &&
    (bibliographyOpen || project.scholarly.references.length > 0);
  function showTab(tab: SettingsTab) {
    if (tab === "scholarly" && editor) ensureBlockIds(editor);
    setPanel(tab);
  }
  const words = plainText(project.content)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return (
    <div
      className={`workspace document-theme ${panel ? "with-cover" : ""}`}
      data-template={project.presentation.templateId}
      data-table-style={resolveStyle(project.presentation).tableStyle}
      data-orientation={resolveStyle(project.presentation).orientation}
      data-pages-from={pageMap ? "pdf" : "editor"}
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
            className={`button secondary settings-button ${panel ? "active" : ""}`}
            aria-label="Ajustes"
            aria-expanded={panel !== null}
            onClick={() => setPanel((v) => (v ? null : "design"))}
          >
            <Icon name="settings" />
            <span>Ajustes</span>
          </button>
          <button
            className="button secondary history-button"
            aria-label="Historial de versiones"
            title="Volver a una versión anterior"
            onClick={() => setHistoryOpen(true)}
          >
            <Icon name="restore" />
            <span>Historial</span>
          </button>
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
          <nav aria-label="Apartados del documento">
            <button
              className="outline-link outline-special"
              onClick={() => reveal(".cover-sheet")}
            >
              <Icon name="documents" size={14} />
              Portada
            </button>
            {project.scholarly.toc ? (
              <button
                className="outline-link outline-special"
                onClick={() => reveal(".sheet-toc")}
              >
                <Icon name="toc" size={14} />
                Índice
              </button>
            ) : null}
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
            {showBibliography ? (
              <button
                className="outline-link outline-special"
                onClick={() => reveal(".sheet-bibliography")}
              >
                <Icon name="book" size={14} />
                Bibliografía
              </button>
            ) : null}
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
          <TextEditor
            key={seed.key}
            content={seed.content}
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
            onPages={setContentPages}
            pageMap={pageMap}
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
                onPages={setTocPages}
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
            <span>
              ≈{" "}
              {1 +
                (project.scholarly.toc ? tocPages : 0) +
                contentPages +
                (showBibliography ? 1 : 0)}{" "}
              páginas · A4
            </span>
            <span className="keyboard-hint">⌘ / Ctrl + S para guardar</span>
          </footer>
        </main>
        {panel ? (
          <div
            className="settings-dock"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !e.defaultPrevented) {
                setPanel(null);
                document.querySelector<HTMLElement>(".settings-button")?.focus();
              }
            }}
          >
            <div
              className="settings-tabs"
              role="tablist"
              aria-label="Ajustes del documento"
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const i = SETTINGS_TABS.findIndex(([id]) => id === panel);
                const next =
                  SETTINGS_TABS[
                    (i + (e.key === "ArrowRight" ? 1 : -1) + SETTINGS_TABS.length) %
                      SETTINGS_TABS.length
                  ]![0];
                showTab(next);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLElement>(`#settings-tab-${next}`)
                    ?.focus(),
                );
              }}
            >
              {SETTINGS_TABS.map(([id, label]) => (
                <button
                  key={id}
                  id={`settings-tab-${id}`}
                  role="tab"
                  aria-selected={panel === id}
                  tabIndex={panel === id ? 0 : -1}
                  onClick={() => showTab(id)}
                >
                  {label}
                </button>
              ))}
              <button
                className="icon-button settings-close"
                aria-label="Cerrar ajustes"
                title="Cerrar ajustes"
                onClick={() => setPanel(null)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
            {panel === "scholarly" ? (
              <ScholarlyPanel
                value={project.scholarly}
                context={references}
                onChange={(scholarly) =>
                  session.update({ ...session.current, scholarly })
                }
                onClose={() => setPanel(null)}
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
            ) : panel === "style" ? (
              <StylePanel
                project={project}
                onChange={(next) => session.update(next)}
                onClose={() => setPanel(null)}
              />
            ) : (
              <DesignPanel
                project={project}
                onChange={(next) => session.update(next)}
                onClose={() => setPanel(null)}
              />
            )}
          </div>
        ) : null}
      </div>
      {historyOpen ? (
        <HistoryDialog
          projectId={project.id}
          onRestore={restoreVersion}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}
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
