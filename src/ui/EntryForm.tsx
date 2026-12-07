import { useEffect, useRef, useState } from "react";
import { validateEntry, type BibliographicEntry } from "../scholarly/model.js";
export const blankEntry = (title = ""): BibliographicEntry => ({
  id: crypto.randomUUID(),
  author: "",
  title: title.slice(0, 400),
  year: "",
  publication: "",
  url: "",
  doi: "",
});
/** Añade o sustituye una ficha respetando el máximo de referencias. */
export function upsertReference(
  references: BibliographicEntry[],
  entry: BibliographicEntry,
): BibliographicEntry[] {
  const valid = validateEntry(entry);
  if (references.some((r) => r.id === valid.id))
    return references.map((r) => (r.id === valid.id ? valid : r));
  if (references.length >= 200)
    throw Error("Puedes guardar hasta 200 referencias.");
  return [...references, valid];
}
const FIELDS = [
  ["author", "Autor o autores", 200],
  ["title", "Título de la referencia", 400],
  ["year", "Año", 40],
  ["publication", "Editorial o publicación", 240],
  ["url", "URL", 2048],
  ["doi", "DOI", 200],
] as const;
/**
 * Ficha bibliográfica. No es un <form> para poder usarse dentro de otros
 * formularios; Enter en un campo guarda.
 */
export default function EntryForm({
  initial,
  onSave,
  onCancel,
  saveLabel = "Guardar ficha",
}: {
  initial: BibliographicEntry;
  /** Puede lanzar un error con un mensaje para mostrarlo en la ficha. */
  onSave: (entry: BibliographicEntry) => void;
  onCancel: () => void;
  saveLabel?: string;
}) {
  const [entry, setEntry] = useState(initial),
    [error, setError] = useState("");
  const firstField = useRef<HTMLInputElement>(null);
  const shown = useRef(initial);
  useEffect(() => {
    // Solo una ficha distinta sustituye lo escrito; al abrirla ya está cargada.
    if (shown.current !== initial) {
      shown.current = initial;
      setEntry(initial);
      setError("");
    }
    // Tras el foco inicial del diálogo que la contiene.
    const frame = requestAnimationFrame(() => firstField.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [initial]);
  function save() {
    try {
      onSave(validateEntry(entry));
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se ha podido guardar la ficha.",
      );
    }
  }
  return (
    <div
      className="bibliography-form"
      role="group"
      aria-label="Ficha bibliográfica"
    >
      <p className="field-note">
        Los campos marcados con <span aria-hidden="true">*</span> son
        obligatorios.
      </p>
      {FIELDS.map(([key, label, max], index) => (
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
            aria-required={key === "title" ? true : undefined}
            type="text"
            maxLength={max}
            value={entry[key]}
            onChange={(e) => {
              // Sobre la ficha más reciente: dos cambios seguidos no se pisan.
              const value = e.target.value;
              setEntry((current) => ({ ...current, [key]: value }));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
            }}
          />
        </label>
      ))}
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="grid-actions">
        <button type="button" className="button primary" onClick={save}>
          {saveLabel}
        </button>
        <button type="button" className="text-button" onClick={onCancel}>
          Cancelar ficha
        </button>
      </div>
    </div>
  );
}
