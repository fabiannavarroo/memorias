import { useEffect, useRef, useState } from "react";
import {
  validateEntry,
  type BibliographicEntry,
  type ScholarlySettings,
  type ReferenceContext,
} from "../scholarly/model.js";
import { tocEntries, renderBibliography } from "../scholarly/render.js";
import { Icon } from "./Icons.js";
const blank = (): BibliographicEntry => ({
  id: crypto.randomUUID(),
  author: "",
  title: "",
  year: "",
  publication: "",
  url: "",
  doi: "",
});
export default function ScholarlyPanel({
  value,
  context,
  onChange,
  onCite,
  onClose,
}: {
  value: ScholarlySettings;
  context: ReferenceContext;
  onChange: (s: ScholarlySettings) => void;
  onCite: (id: string) => void;
  onClose: () => void;
}) {
  const [entry, setEntry] = useState<BibliographicEntry | null>(null),
    [error, setError] = useState("");
  const firstField = useRef<HTMLInputElement>(null);
  const entryId = entry?.id;
  useEffect(() => {
    if (entryId) firstField.current?.focus();
  }, [entryId]);
  const patch = (changes: Partial<ScholarlySettings>) =>
    onChange({ ...value, ...changes });
  function move(index: number, direction: number) {
    const references = [...value.references],
      target = index + direction;
    if (target < 0 || target >= references.length) return;
    [references[index], references[target]] = [
      references[target]!,
      references[index]!,
    ];
    patch({ references });
  }
  return (
    <aside
      className="cover-panel scholarly-panel"
      aria-label="Bibliografía e índice"
    >
      <div className="panel-heading">
        <div className="panel-title-row">
          <span className="eyebrow">REFERENCIAS</span>
          <button
            className="icon-button"
            aria-label="Cerrar bibliografía e índice"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <h2>Bibliografía e índice</h2>
        <p>
          Organiza tus fuentes y apartados. Las citas y los números se
          actualizan con el documento.
        </p>
      </div>
      <details open>
        <summary>Referencias bibliográficas</summary>
        <p className="field-note">
          Añade tus fuentes y usa Citar para enlazarlas con el texto.
        </p>
        <button
          className="button secondary"
          onClick={() => {
            setEntry(blank());
            setError("");
          }}
        >
          Añadir referencia
        </button>
        {entry ? (
          <form
            className="bibliography-form"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                const valid = validateEntry(entry),
                  exists = value.references.some((r) => r.id === valid.id);
                if (!exists && value.references.length >= 200)
                  throw Error("Puedes guardar hasta 200 referencias.");
                patch({
                  references: exists
                    ? value.references.map((r) =>
                        r.id === valid.id ? valid : r,
                      )
                    : [...value.references, valid],
                });
                setEntry(null);
                setError("");
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "No se ha podido guardar la ficha.",
                );
              }
            }}
          >
            <p className="field-note">
              Los campos marcados con <span aria-hidden="true">*</span> son
              obligatorios.
            </p>
            {(
              [
                ["author", "Autor o autores", 200],
                ["title", "Título de la referencia", 400],
                ["year", "Año", 40],
                ["publication", "Editorial o publicación", 240],
                ["url", "URL", 2048],
                ["doi", "DOI", 200],
              ] as const
            ).map(([key, label, max], index) => (
              <label className="field compact" key={key}>
                <span>
                  {label}
                  {key === "title" ? (
                    <span className="required-mark" aria-hidden="true">
                      *
                    </span>
                  ) : null}
                </span>
                <input
                  ref={index === 0 ? firstField : undefined}
                  required={key === "title"}
                  aria-required={key === "title" ? true : undefined}
                  type="text"
                  maxLength={max}
                  value={entry[key]}
                  onChange={(e) =>
                    setEntry({ ...entry, [key]: e.target.value })
                  }
                />
              </label>
            ))}
            <div className="grid-actions">
              <button className="button primary">Guardar ficha</button>
              <button
                type="button"
                className="text-button"
                onClick={() => setEntry(null)}
              >
                Cancelar ficha
              </button>
            </div>
          </form>
        ) : null}
        <ol className="reference-list">
          {value.references.map((r, i) => (
            <li key={r.id}>
              <strong>
                [{i + 1}] {r.title}
              </strong>
              <p>{[r.author, r.year].filter(Boolean).join(" · ")}</p>
              <div className="reference-list-actions">
                <button
                  className="text-button"
                  aria-label={`Citar referencia ${i + 1}`}
                  onClick={() => onCite(r.id)}
                >
                  Citar
                </button>
                <button
                  className="text-button"
                  aria-label={`Editar referencia ${i + 1}`}
                  onClick={() => {
                    setEntry({ ...r });
                    setError("");
                  }}
                >
                  Editar
                </button>
                <button
                  className="text-button"
                  aria-label={`Subir referencia ${i + 1}`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  className="text-button"
                  aria-label={`Bajar referencia ${i + 1}`}
                  disabled={i === value.references.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                <button
                  className="text-button danger-text"
                  aria-label={`Eliminar referencia ${i + 1}`}
                  onClick={() => {
                    if (context.uses.get(r.id)) {
                      setError(
                        `Esta referencia se utiliza en ${context.uses.get(r.id)} citas. Elimina o cambia esas citas antes de borrar la ficha.`,
                      );
                      return;
                    }
                    patch({
                      references: value.references.filter((x) => x.id !== r.id),
                    });
                    if (entry?.id === r.id) setEntry(null);
                    setError("");
                  }}
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ol>
        <label className="check-field">
          <input
            type="checkbox"
            checked={value.bibliography}
            onChange={(e) => patch({ bibliography: e.target.checked })}
          />
          Incluir bibliografía al final
        </label>
      </details>
      <details open>
        <summary>Numeración e índice</summary>
        <label className="check-field">
          <input
            type="checkbox"
            checked={value.numberObjects}
            onChange={(e) => patch({ numberObjects: e.target.checked })}
          />
          Numerar figuras y tablas
        </label>
        <p className="field-note">
          Imágenes y gráficas comparten la secuencia Figura; las tablas tienen
          su propia secuencia.
        </p>
        <label className="check-field">
          <input
            type="checkbox"
            checked={value.sectionNumbers}
            onChange={(e) => patch({ sectionNumbers: e.target.checked })}
          />
          Numerar apartados automáticamente
        </label>
        <p className="field-note">
          Los prefijos se añaden a tus títulos. Si ya llevan números escritos,
          puedes retirarlos del texto.
        </p>
        <label className="check-field">
          <input
            type="checkbox"
            checked={value.toc}
            onChange={(e) => patch({ toc: e.target.checked })}
          />
          Incluir índice paginado
        </label>
        <label className="field compact">
          Niveles del índice
          <select
            aria-label="Niveles del índice"
            value={value.tocDepth}
            onChange={(e) =>
              patch({ tocDepth: Number(e.target.value) as 1 | 2 | 3 })
            }
          >
            <option value={1}>Títulos de nivel 1</option>
            <option value={2}>Hasta nivel 2</option>
            <option value={3}>Hasta nivel 3</option>
          </select>
        </label>
        {value.toc ? (
          <div className="toc-quick-preview">
            <strong>Contenido del índice</strong>
            <ul>
              {tocEntries(context).map((t) => (
                <li key={t.anchor} className={`level-${t.level}`}>
                  {t.title}
                </li>
              ))}
            </ul>
            <p className="field-note">
              Los números de página se calculan y verifican al generar el PDF.
            </p>
          </div>
        ) : null}
        <label className="check-field">
          <input
            type="checkbox"
            checked={value.pageLimit !== null}
            onChange={(e) => patch({ pageLimit: e.target.checked ? 50 : null })}
          />
          Avisar al superar un límite de páginas
        </label>
        {value.pageLimit !== null ? (
          <label className="field compact">
            Límite orientativo de páginas
            <input
              type="number"
              min={1}
              max={500}
              step={1}
              value={value.pageLimit}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1 && n <= 500)
                  patch({ pageLimit: n });
              }}
            />
          </label>
        ) : null}
      </details>
      {value.references.length && value.bibliography ? (
        <details>
          <summary>Vista rápida de bibliografía</summary>
          <div
            className="document-body bibliography-quick-preview"
            dangerouslySetInnerHTML={{ __html: renderBibliography(context) }}
          />
        </details>
      ) : null}
      {context.problems.length ? (
        <div className="notice error" role="alert">
          {context.problems.join(" ")}
        </div>
      ) : null}
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
    </aside>
  );
}
