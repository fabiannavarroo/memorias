import { useState } from "react";
import type { ReferenceContext } from "../scholarly/model.js";
import type { RichNode } from "../domain/project.js";
import { Modal } from "./Modal.js";
import EntryForm, { blankEntry } from "./EntryForm.js";
import type { BibliographicEntry } from "../scholarly/model.js";
export default function ReferenceDialog({
  type,
  context,
  initial,
  createTitle,
  onCreateSource,
  onSave,
  onClose,
}: {
  type: "citation" | "crossReference";
  context: ReferenceContext;
  initial?: RichNode;
  /** Abre directamente la ficha de una fuente nueva con este título. */
  createTitle?: string;
  /** Guarda una fuente nueva; puede lanzar un error con su motivo. */
  onCreateSource?: (entry: BibliographicEntry) => void;
  onSave: (attrs: NonNullable<RichNode["attrs"]>) => void;
  onClose: () => void;
}) {
  const [target, setTarget] = useState(
      initial?.attrs?.referenceId ?? initial?.attrs?.targetId ?? "",
    ),
    [locator, setLocator] = useState(initial?.attrs?.locator ?? ""),
    [error, setError] = useState(""),
    [newSource, setNewSource] = useState<BibliographicEntry | null>(() =>
      createTitle !== undefined ? blankEntry(createTitle) : null,
    );
  const options =
    type === "citation"
      ? context.settings.references.map((r, i) => ({
          id: r.id,
          label: `[${i + 1}] ${r.author ? `${r.author} · ` : ""}${r.title}`,
        }))
      : context.targets.map((t) => ({
          id: t.id,
          label: `${t.label} · ${t.title}`,
        }));
  return (
    <Modal
      title={type === "citation" ? "Cita bibliográfica" : "Referencia cruzada"}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            onSave(
              type === "citation"
                ? { referenceId: target, locator }
                : { targetId: target },
            );
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "No se ha podido insertar.",
            );
          }
        }}
      >
        <p className="modal-description">
          {type === "citation"
            ? "El número se actualizará al reorganizar la bibliografía."
            : "El enlace seguirá al destino aunque se cambie su número o posición."}
        </p>
        <label className="field">
          {type === "citation" ? "Referencia bibliográfica" : "Destino"}
          <select
            aria-label={
              type === "citation" ? "Referencia bibliográfica" : "Destino"
            }
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <option value="">Selecciona una opción</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        {type === "citation" && onCreateSource ? (
          newSource ? (
            <EntryForm
              initial={newSource}
              saveLabel="Guardar fuente"
              onSave={(entry) => {
                onCreateSource(entry);
                setTarget(entry.id);
                setNewSource(null);
              }}
              onCancel={() => setNewSource(null)}
            />
          ) : (
            <button
              type="button"
              className="button secondary"
              onClick={() => setNewSource(blankEntry())}
            >
              + Nueva fuente
            </button>
          )
        ) : null}
        {!options.length && !newSource ? (
          <p className="notice">
            {type === "citation"
              ? "Todavía no hay fuentes. Crea una con «+ Nueva fuente»."
              : "Añade títulos, imágenes, gráficas o tablas al documento."}
          </p>
        ) : null}
        {type === "citation" ? (
          <label className="field">
            Localizador opcional
            <input
              maxLength={80}
              value={locator}
              onChange={(e) => setLocator(e.target.value)}
              placeholder="p. 20"
            />
          </label>
        ) : null}
        {error ? (
          <p role="alert" className="notice error">
            {error}
          </p>
        ) : null}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="button primary"
            disabled={!options.some((o) => o.id === target)}
          >
            {initial ? "Guardar referencia" : "Insertar referencia"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
