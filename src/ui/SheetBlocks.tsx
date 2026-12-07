import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MAX_AUTHOR_LENGTH, type Project } from "../domain/project.js";
import type {
  BibliographicEntry,
  ReferenceContext,
  ScholarlySettings,
} from "../scholarly/model.js";
import { tocEntries } from "../scholarly/render.js";
import EntryForm, { blankEntry, upsertReference } from "./EntryForm.js";
type CoverKey = keyof Project["cover"];
/**
 * Portada editable como primera página. Reproduce la estructura de la portada
 * del PDF; los campos vacíos solo se ven aquí, como indicaciones.
 */
export function CoverSheet({
  project,
  onChange,
}: {
  project: Project;
  onChange: (project: Project) => void;
}) {
  const c = project.cover;
  const set = (key: Exclude<CoverKey, "logo">, value: string) =>
    onChange({
      ...project,
      cover: { ...c, [key]: value },
      ...(key === "institution" ? { institutionId: "custom" as const } : {}),
    });
  const field = (
    key: Exclude<CoverKey, "logo">,
    label: string,
    max: number,
    prefix?: string,
    multiline = false,
  ): ReactNode => (
    <span className="cover-line">
      {prefix && c[key] ? <span>{prefix}: </span> : null}
      {/* Área de una línea que se ajusta al ancho, como en la portada del PDF. */}
      <textarea
        className="cover-field cover-wrap-field"
        aria-label={label}
        placeholder={label}
        maxLength={max}
        rows={1}
        value={c[key]}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !multiline) e.preventDefault();
        }}
        onChange={(e) =>
          set(key, multiline ? e.target.value : e.target.value.replace(/\n/g, " "))
        }
      />
    </span>
  );
  return (
    <>
      <div className="page-label">
        PORTADA <span>· Primera página, editable</span>
      </div>
      <div className="writing-paper cover-sheet">
        <section
          className={`cover document-cover cover-${project.presentation.coverId}`}
          aria-label="Portada"
        >
          <div className="cover-identity">
            {c.logo ? (
              <CoverLogo
                src={c.logo.dataUrl}
                size={c.logoSize ?? 100}
                onSize={(logoSize) =>
                  onChange({ ...project, cover: { ...c, logoSize } })
                }
              />
            ) : null}
            <p className="cover-institution">
              {field("institution", "Universidad o institución", 180)}
            </p>
            <p className="cover-school">
              {field("school", "Facultad o escuela", 180)}
              {field("degree", "Titulación", 180)}
              {field("subject", "Asignatura", 180)}
            </p>
          </div>
          <div className="project-cover-title">
            <h1>
              <textarea
                className="cover-field cover-title-field"
                aria-label="Título del documento"
                maxLength={180}
                rows={1}
                value={project.title}
                onChange={(e) => {
                  const title = e.target.value.replace(/\n/g, " ");
                  if (title.trim()) onChange({ ...project, title });
                }}
              />
            </h1>
            <p className="cover-subtitle">
              {field("subtitle", "Subtítulo", 240)}
            </p>
            <span className="cover-rule" />
          </div>
          <div className="cover-people">
            {/* Un autor por línea: Intro añade el siguiente debajo. */}
            <p className="cover-authors">
              {field(
                "author",
                "Autor o autores (uno por línea)",
                MAX_AUTHOR_LENGTH,
                undefined,
                true,
              )}
            </p>
            <p className="cover-detail">
              {field("tutor", "Profesor o tutor", 180, "Profesor o tutor")}
            </p>
            <p className="cover-detail">
              {field(
                "studentId",
                "Identificador de estudiante",
                80,
                "Identificador de estudiante",
              )}
            </p>
            <p className="cover-detail">
              {field("group", "Grupo", 80, "Grupo")}
            </p>
            <p className="cover-detail">
              {field("academicYear", "Curso académico", 80, "Curso académico")}
            </p>
          </div>
          <p className="project-cover-date">
            {field("date", "Fecha de portada", 80)}
          </p>
        </section>
      </div>
    </>
  );
}
const clampLogo = (v: number) => Math.round(Math.min(250, Math.max(40, v)));
/**
 * Logotipo de la portada con un tirador para cambiar su tamaño como una
 * imagen. El tamaño es relativo al que fija el diseño de portada elegido.
 */
function CoverLogo({
  src,
  size,
  onSize,
}: {
  src: string;
  size: number;
  onSize: (size: number) => void;
}) {
  const [live, setLive] = useState<number | null>(null);
  const shown = live ?? size;
  function drag(event: React.PointerEvent<HTMLSpanElement>) {
    event.preventDefault();
    const img = event.currentTarget.parentElement?.querySelector("img");
    const startX = event.clientX,
      startY = event.clientY,
      width = img?.getBoundingClientRect().width || 100;
    let next = size;
    const move = (e: PointerEvent) => {
      const delta = (e.clientX - startX + (e.clientY - startY)) / 2;
      next = clampLogo(size * (1 + delta / width));
      setLive(next);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setLive(null);
      if (next !== size) onSize(next);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }
  return (
    <span
      className="cover-logo-frame"
      style={{ "--logo-scale": shown / 100 } as React.CSSProperties}
    >
      <img className="cover-logo" src={src} alt="Logotipo aportado por el usuario" />
      <span
        className="logo-handle"
        role="slider"
        tabIndex={0}
        aria-label="Tamaño del logotipo"
        aria-valuemin={40}
        aria-valuemax={250}
        aria-valuenow={shown}
        aria-valuetext={`${shown} %`}
        title="Arrastra para cambiar el tamaño del logotipo"
        onPointerDown={drag}
        onKeyDown={(e) => {
          const step =
            e.key === "ArrowRight" || e.key === "ArrowUp"
              ? 10
              : e.key === "ArrowLeft" || e.key === "ArrowDown"
                ? -10
                : 0;
          if (!step) return;
          e.preventDefault();
          onSize(clampLogo(size + step));
        }}
      />
      {live !== null ? <span className="logo-size">{live} %</span> : null}
    </span>
  );
}
/**
 * Índice en vivo: refleja los títulos; las páginas se calculan en el PDF.
 * Si no cabe en una hoja, continúa en las siguientes: se mide entero en una
 * hoja oculta y se reparte por entradas, sin partir ninguna.
 */
export function TocBlock({
  context,
  onRemove,
  onGo,
  onPages,
}: {
  context: ReferenceContext;
  onRemove: () => void;
  onGo: (blockId: string) => void;
  /** Hojas que ocupa el índice en la vista por páginas. */
  onPages?: (pages: number) => void;
}) {
  const entries = context.settings.toc ? tocEntries(context) : [];
  const measure = useRef<HTMLDivElement>(null);
  // Índice de la primera entrada de cada hoja.
  const [starts, setStarts] = useState<number[]>([0]);
  const signature = entries.map((e) => `${e.level}:${e.title}`).join("\n");
  useLayoutEffect(() => {
    const paper = measure.current;
    if (!paper) return;
    const run = () => {
      if (!paper.offsetWidth) return;
      const landscape =
        paper.closest("[data-orientation]")?.getAttribute("data-orientation") ===
        "landscape";
      const page = paper.offsetWidth * (landscape ? 210 / 297 : 297 / 210);
      const block = paper.querySelector<HTMLElement>(".sheet-toc");
      const top = block ? parseFloat(getComputedStyle(block).paddingTop) || 0 : 0;
      const bottom =
        paper.querySelector<HTMLElement>(".toc-bottom-margin")?.offsetHeight ?? 0;
      const items = [...paper.querySelectorAll<HTMLElement>("li")];
      const actions = paper.querySelector<HTMLElement>(".sheet-block-actions");
      const next = [0];
      let limit = page - bottom;
      items.forEach((li, i) => {
        if (li.offsetTop + li.offsetHeight > limit && i > next[next.length - 1]!) {
          next.push(i);
          limit = li.offsetTop - top + page - bottom;
        }
      });
      // La nota final no queda fuera de la última hoja.
      const last = items.length - 1;
      if (
        actions &&
        last > next[next.length - 1]! &&
        actions.offsetTop + actions.offsetHeight > limit
      )
        next.push(last);
      setStarts((prev) => (prev.join() === next.join() ? prev : next));
    };
    run();
    const observer = new ResizeObserver(run);
    observer.observe(paper);
    void document.fonts?.ready.then(run);
    return () => observer.disconnect();
  }, [signature, context.settings.toc]);
  useEffect(() => {
    onPages?.(context.settings.toc ? starts.length : 0);
  }, [starts.length, context.settings.toc, onPages]);
  if (!context.settings.toc) return null;
  const list = (from: number, to: number) => (
    <ol>
      {entries.slice(from, to).map((entry) => (
        <li key={entry.anchor} className={`toc-level-${entry.level}`}>
          <a
            href={`#${entry.anchor}`}
            onClick={(e) => {
              e.preventDefault();
              if (entry.anchor.startsWith("mem-block-"))
                onGo(entry.anchor.slice("mem-block-".length));
              else
                document
                  .querySelector(".sheet-bibliography")
                  ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            {entry.title}
          </a>
        </li>
      ))}
    </ol>
  );
  const actions = (
    <div className="sheet-block-actions">
      <small>Los números de página se añaden al generar el PDF.</small>
      <button type="button" className="text-button" onClick={onRemove}>
        Quitar índice
      </button>
    </div>
  );
  const empty = <p>Añade títulos al documento para generar el índice.</p>;
  const shown = entries.length ? starts : [0];
  return (
    <div className="toc-pages">
      <div
        ref={measure}
        className="writing-paper sheet-page toc-measure"
        aria-hidden="true"
        inert
      >
        <div className="sheet-block sheet-toc">
          <nav className="document-toc">
            <h1>Índice de contenidos</h1>
            {entries.length ? list(0, entries.length) : empty}
          </nav>
          {actions}
        </div>
        <span className="toc-bottom-margin" />
      </div>
      {shown.map((from, page) => {
        const to = shown[page + 1] ?? entries.length;
        const final = page === shown.length - 1;
        return (
          <div key={page} className="writing-paper sheet-page">
            <div className="sheet-block sheet-toc">
              <nav
                className="document-toc"
                aria-label={
                  page
                    ? `Índice de contenidos (continuación, hoja ${page + 1})`
                    : "Índice de contenidos"
                }
              >
                {page ? null : <h1>Índice de contenidos</h1>}
                {entries.length ? list(from, to) : empty}
              </nav>
              {final ? actions : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
/** Bibliografía editable al final de la hoja; las citas siguen su id. */
export function BibliographyBlock({
  settings,
  context,
  open,
  onChange,
  onRemove,
}: {
  settings: ScholarlySettings;
  context: ReferenceContext;
  /** Se muestra aunque aún no haya fuentes (al insertarla desde el menú). */
  open: boolean;
  onChange: (settings: ScholarlySettings) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState<BibliographicEntry | null>(null),
    [error, setError] = useState("");
  if (!settings.bibliography || (!open && !settings.references.length))
    return null;
  const save = (entry: BibliographicEntry) => {
    onChange({
      ...settings,
      references: upsertReference(settings.references, entry),
    });
    setEditing(null);
    setError("");
  };
  return (
    <section
      className="sheet-block sheet-bibliography document-bibliography"
      aria-label="Bibliografía"
    >
      <h1>Bibliografía</h1>
      {settings.references.length ? (
        <ol>
          {settings.references.map((r, i) =>
            editing?.id === r.id ? (
              <li key={r.id}>
                <span className="bibliography-number">[{i + 1}]</span>
                <EntryForm
                  initial={editing}
                  onSave={save}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={r.id}>
                <span className="bibliography-number">[{i + 1}]</span>
                <div>
                  {[r.author, r.title, r.year, r.publication]
                    .filter(Boolean)
                    .join(". ")}
                  {r.url ? `. ${r.url}` : ""}
                  {r.doi ? `. DOI: ${r.doi}` : ""}
                  <span className="sheet-entry-actions">
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Editar referencia ${i + 1}`}
                      onClick={() => {
                        setEditing({ ...r });
                        setError("");
                      }}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="text-button danger-text"
                      aria-label={`Eliminar referencia ${i + 1}`}
                      onClick={() => {
                        const uses = context.uses.get(r.id);
                        if (uses) {
                          setError(
                            `La referencia [${i + 1}] se utiliza en ${uses} citas. Elimina o cambia esas citas antes de borrarla.`,
                          );
                          return;
                        }
                        onChange({
                          ...settings,
                          references: settings.references.filter(
                            (x) => x.id !== r.id,
                          ),
                        });
                        setError("");
                      }}
                    >
                      Eliminar
                    </button>
                  </span>
                </div>
              </li>
            ),
          )}
        </ol>
      ) : (
        <p className="sheet-block-note">
          Aún no hay fuentes. Añádelas aquí o escribe «@» en el texto para citar
          y crear una al momento.
        </p>
      )}
      {editing && !settings.references.some((r) => r.id === editing.id) ? (
        <EntryForm
          initial={editing}
          saveLabel="Guardar fuente"
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      ) : null}
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="sheet-block-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setEditing(blankEntry());
            setError("");
          }}
        >
          + Nueva fuente
        </button>
        <button type="button" className="text-button" onClick={onRemove}>
          Quitar bibliografía
        </button>
      </div>
    </section>
  );
}
