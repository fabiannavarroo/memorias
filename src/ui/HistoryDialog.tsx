import { useEffect, useState } from "react";
import { repository } from "../persistence/repository.js";
import {
  VERSION_INTERVAL_MINUTES,
  type ProjectVersion,
} from "../persistence/versions.js";
import { Modal } from "./Modal.js";
function when(iso: string): string {
  const date = new Date(iso),
    today = new Date();
  const day = (d: Date) => d.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const time = date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (day(date) === day(today)) return `Hoy, ${time}`;
  if (day(date) === day(yesterday)) return `Ayer, ${time}`;
  return `${date.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}, ${time}`;
}
/** Copias automáticas del documento, para volver a una versión anterior. */
export default function HistoryDialog({
  projectId,
  onRestore,
  onClose,
}: {
  projectId: string;
  onRestore: (key: number) => Promise<void>;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<ProjectVersion[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void repository
      .versions(projectId)
      .then((list) => active && setVersions(list))
      .catch(() => active && setError("No se ha podido leer el historial."));
    return () => {
      active = false;
    };
  }, [projectId]);
  return (
    <Modal title="Historial de versiones" onClose={onClose}>
      <p className="modal-description">
        Mientras escribes se guarda una copia cada {VERSION_INTERVAL_MINUTES}{" "}
        minutos en este navegador. Se conservan las más recientes y una por día
        durante un mes. Al restaurar, la versión actual se guarda antes aquí,
        así que no pierdes nada.
      </p>
      {error ? (
        <p className="notice error" role="alert">
          {error}
        </p>
      ) : null}
      {versions === null && !error ? <p role="status">Cargando…</p> : null}
      {versions?.length === 0 ? (
        <p className="history-empty">
          Aún no hay copias. La primera se guarda en cuanto edites el documento.
        </p>
      ) : null}
      {versions?.length ? (
        <ol className="history-list" aria-label="Versiones guardadas">
          {versions.map((v) => (
            <li key={v.key}>
              <div>
                <strong>{when(v.savedAt)}</strong>
                <small>
                  {v.words} {v.words === 1 ? "palabra" : "palabras"}
                  {v.reason === "restore" ? " · antes de restaurar" : ""}
                  {" · "}
                  {v.title}
                </small>
              </div>
              <button
                type="button"
                className="button secondary"
                disabled={busy !== null}
                aria-label={`Restaurar la versión de ${when(v.savedAt)}`}
                onClick={() => {
                  setBusy(v.key!);
                  setError("");
                  onRestore(v.key!).catch((e: unknown) => {
                    setBusy(null);
                    setError(
                      e instanceof Error
                        ? e.message
                        : "No se ha podido restaurar esta versión.",
                    );
                  });
                }}
              >
                {busy === v.key ? "Restaurando…" : "Restaurar"}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </Modal>
  );
}
