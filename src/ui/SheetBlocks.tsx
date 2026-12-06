import React, { useState, type ReactNode } from "react";
import type { Project } from "../domain/project.js";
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
          if (e.key === "Enter") e.preventDefault();
        }}
        onChange={(e) => set(key, e.target.value.replace(/\n/g, " "))}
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
            <p>{field("author", "Autor o autores", 180)}</p>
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
/** Índice en vivo: refleja los títulos; las páginas se calculan en el PDF. */
export function TocBlock({
  context,
  onRemove,
  onGo,
}: {
  context: ReferenceContext;
  onRemove: () => void;
  onGo: (blockId: string) => void;
}) {
  if (!context.settings.toc) return null;
  const entries = tocEntries(context);
  return (
    <div className="sheet-block sheet-toc">
      <nav className="document-toc" aria-label="Índice de contenidos">
        <h1>Índice de contenidos</h1>
        {entries.length ? (
          <ol>
            {entries.map((entry) => (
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
        ) : (
          <p>Añade títulos al documento para generar el índice.</p>
        )}
      </nav>
      <div className="sheet-block-actions">
        <small>Los números de página se añaden al generar el PDF.</small>
        <button type="button" className="text-button" onClick={onRemove}>
          Quitar índice
        </button>
      </div>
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
