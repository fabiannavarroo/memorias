import type { Project } from "../domain/project.js";
import { Icon } from "./Icons.js";
const fields = [
  ["institution", "Universidad o institución", 180],
  ["school", "Facultad o escuela", 180],
  ["author", "Autor o autores", 180],
  ["tutor", "Profesor o tutor", 180],
  ["subtitle", "Subtítulo", 240],
  ["date", "Fecha de portada", 80],
  ["degree", "Titulación", 180],
  ["subject", "Asignatura", 180],
  ["studentId", "Identificador de estudiante", 80],
  ["group", "Grupo", 80],
  ["academicYear", "Curso académico", 80],
] as const;
export default function CoverPanel({
  project,
  onChange,
  onClose,
}: {
  project: Project;
  onChange: (project: Project) => void;
  onClose: () => void;
}) {
  return (
    <aside className="cover-panel" aria-label="Datos de portada">
      <div className="panel-heading">
        <div className="panel-title-row">
          <span className="eyebrow">EL DOCUMENTO</span>
          <button
            className="icon-button"
            aria-label="Cerrar datos de portada"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <h2>Datos de portada</h2>
        <p>Se incluirán en la primera página del PDF.</p>
      </div>
      {fields.map(([key, label, max]) => (
        <label className="field compact" key={key}>
          {label}
          <input
            maxLength={max}
            value={project.cover[key]}
            onChange={(e) =>
              onChange({
                ...project,
                cover: { ...project.cover, [key]: e.target.value },
                ...(key === "institution"
                  ? { institutionId: "custom" as const }
                  : {}),
              })
            }
            placeholder="Opcional"
          />
        </label>
      ))}
      <div className="panel-note">
        <strong>Una base académica</strong>
        <p>
          El diseño se elige en «Universidad y diseño». El contenido empieza en
          la página 1, después de la portada.
        </p>
      </div>
    </aside>
  );
}
