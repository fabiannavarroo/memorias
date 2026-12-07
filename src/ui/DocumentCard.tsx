import type { CSSProperties } from "react";
import { styleVariables } from "../templates/style.js";
import { getTemplate, getCover } from "../templates/catalog.js";
import { coverAuthors, plainText, type Project } from "../domain/project.js";
import { downloadBackup } from "../transfer/backup.js";
import { Icon } from "./Icons.js";
import { closeMenuOnEscape } from "./menu.js";
const changed = (date: string) =>
  new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
interface Props {
  project: Project;
  busy: boolean;
  onOpen: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onTrash: () => void;
  onRestore: () => void;
}
export default function DocumentCard({
  project,
  busy,
  onOpen,
  onRename,
  onDuplicate,
  onTrash,
  onRestore,
}: Props) {
  return (
    <article className="document-card">
      <button
        className="document-open"
        onClick={onOpen}
        disabled={!!project.deletedAt || busy}
        aria-label={`Abrir ${project.title}`}
      >
        <div
          className={`cover-mini document-theme mini-${project.presentation.coverId}`}
          data-template={project.presentation.templateId}
          style={styleVariables(project.presentation) as CSSProperties}
        >
          {project.cover.logo ? (
            <img
              className="mini-logo"
              src={project.cover.logo.dataUrl}
              alt=""
            />
          ) : null}
          <span className="mini-institution">
            {project.cover.institution || "MEMORIA ACADÉMICA"}
          </span>
          <div className="mini-title">{project.title}</div>
          <span className="mini-rule" />
          <span className="mini-author">
            {coverAuthors(project.cover.author).join(", ") || "Documento personal"}
          </span>
          <div className="mini-lines">
            {plainText(project.content).slice(0, 130) ||
              "Una nueva página para tus ideas."}
          </div>
        </div>
      </button>
      <div className="card-info">
        <div>
          <h3>{project.title}</h3>
          <p>{project.cover.institution || "Documento académico"}</p>
        </div>
        <details className="card-menu" onKeyDown={closeMenuOnEscape}>
          <summary
            aria-label={`Opciones de ${project.title}`}
            title="Más opciones"
          >
            <Icon name="more" />
          </summary>
          <div
            className="menu-panel"
            onClick={(e) => {
              if ((e.target as Element).closest("button"))
                e.currentTarget.closest("details")?.removeAttribute("open");
            }}
          >
            {project.deletedAt ? null : (
              <>
                <button onClick={onRename}>
                  <Icon name="settings" />
                  Renombrar
                </button>
                <button disabled={busy} onClick={onDuplicate}>
                  <Icon name="copy" />
                  Duplicar
                </button>
              </>
            )}
            <button onClick={() => downloadBackup(project)}>
              <Icon name="download" />
              Guardar copia editable
            </button>
            {!project.deletedAt ? (
              <button className="danger-text" onClick={onTrash}>
                <Icon name="trash" />
                Mover a la papelera
              </button>
            ) : null}
          </div>
        </details>
      </div>
      {project.deletedAt ? (
        <button
          className="button secondary card-restore"
          disabled={busy}
          onClick={onRestore}
        >
          <Icon name="restore" />
          Restaurar
        </button>
      ) : null}
      <div className="card-design-label">
        {getTemplate(project.presentation.templateId).name}
        {project.presentation.style ? " · Personalizada" : ""} ·{" "}
        {getCover(project.presentation.coverId).name}
      </div>
      <div className="card-meta">
        <span>{changed(project.updatedAt)}</span>
        <span>
          <span className="saved-dot" />
          Guardado local
        </span>
      </div>
    </article>
  );
}
