import { UNIVERSITIES } from "../institutions/catalog.js";
import { normalizeSearch } from "./menu.js";
import AppearancePicker from "./AppearancePicker.js";
import type { InstitutionId } from "../institutions/catalog.js";
import type { Presentation } from "../templates/catalog.js";
import type { FormEvent } from "react";
import { MAX_AUTHOR_LENGTH, type Project } from "../domain/project.js";
import { Modal } from "./Modal.js";
import { Icon } from "./Icons.js";
import { isStaticSite } from "./deployment.js";
export type LibraryDialog =
  { type: "create" } | { type: "rename" | "trash"; project: Project };
interface Props {
  dialog: LibraryDialog;
  title: string;
  author: string;
  institution: string;
  error: string;
  busy: boolean;
  onClose: () => void;
  onTitle: (value: string) => void;
  onAuthor: (value: string) => void;
  onInstitution: (value: string) => void;
  onSubmit: (event: FormEvent) => Promise<void>;
  onConfirmTrash: () => void;
  setup: { institutionId: InstitutionId; presentation: Presentation };
  onSetup: (value: {
    institutionId: InstitutionId;
    presentation: Presentation;
  }) => void;
}
export default function DocumentDialog({
  dialog,
  title,
  author,
  institution,
  error,
  busy,
  onClose,
  onTitle,
  onAuthor,
  onInstitution,
  onSubmit,
  onConfirmTrash,
  setup,
  onSetup,
}: Props) {
  return (
    <Modal
      title={
        dialog.type === "create"
          ? "Un nuevo comienzo"
          : dialog.type === "rename"
            ? "Renombrar documento"
            : "Mover a la papelera"
      }
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {dialog.type === "trash" ? (
        <>
          <p className="modal-description">
            «{dialog.project.title}» se moverá a la papelera. Podrás recuperarlo
            con todo su contenido.
          </p>
          {error ? (
            <p role="alert" className="notice error">
              {error}
            </p>
          ) : null}
          <div className="modal-actions">
            <button
              className="button secondary"
              onClick={onClose}
              disabled={busy}
            >
              Cancelar
            </button>
            <button
              className="button danger"
              disabled={busy}
              onClick={onConfirmTrash}
            >
              Mover a la papelera
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)}>
          <p className="modal-description">
            {dialog.type === "create"
              ? "Ponle un título. Podrás cambiar estos datos cuando quieras."
              : "El contenido del documento se conservará."}
          </p>
          <label className="field">
            Título del documento
            <input
              autoFocus
              required
              maxLength={180}
              value={title}
              onChange={(e) => onTitle(e.target.value)}
              placeholder="Por ejemplo, Memoria de prácticas"
            />
          </label>
          {dialog.type === "create" ? (
            <>
              <label className="field">
                Autor o autores <small>Opcional · uno por línea</small>
                <textarea
                  className="author-field"
                  rows={1}
                  maxLength={MAX_AUTHOR_LENGTH}
                  value={author}
                  onChange={(e) => onAuthor(e.target.value)}
                  placeholder="Tu nombre"
                />
              </label>
              <label className="field">
                Universidad o institución <small>Opcional</small>
                <input
                  maxLength={180}
                  list="university-suggestions"
                  value={institution}
                  onChange={(e) => {
                    // Una sugerencia aplica su universidad; el resto es libre.
                    const text = normalizeSearch(e.target.value.trim());
                    const match = UNIVERSITIES.find((u) =>
                      [u.name, u.shortName].some(
                        (name) => normalizeSearch(name) === text,
                      ),
                    );
                    if (match && text)
                      onSetup({ ...setup, institutionId: match.id });
                    else onInstitution(e.target.value);
                  }}
                  placeholder="Escribe o elige una universidad"
                />
                <datalist id="university-suggestions">
                  {UNIVERSITIES.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.shortName}
                    </option>
                  ))}
                </datalist>
              </label>
              <div className="creation-design">
                <AppearancePicker
                  compact
                  sample={{ title, author, institution }}
                  value={setup.presentation}
                  onTemplate={(templateId) =>
                    onSetup({
                      ...setup,
                      presentation: { ...setup.presentation, templateId },
                    })
                  }
                  onCover={(coverId) =>
                    onSetup({
                      ...setup,
                      presentation: { ...setup.presentation, coverId },
                    })
                  }
                />
              </div>
              <p className="form-hint">
                <Icon name="shield" size={15} />
                {isStaticSite
                  ? "Se guardará únicamente en este navegador."
                  : "Se guardará únicamente en este ordenador."}
              </p>
            </>
          ) : null}
          {error ? (
            <p role="alert" className="notice error">
              {error}
            </p>
          ) : null}
          <div className="modal-actions">
            <button
              type="button"
              className="button secondary"
              onClick={onClose}
              disabled={busy}
            >
              Cancelar
            </button>
            <button className="button primary" disabled={busy || !title.trim()}>
              {busy
                ? "Guardando…"
                : dialog.type === "create"
                  ? "Crear y empezar a escribir"
                  : "Guardar nombre"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
