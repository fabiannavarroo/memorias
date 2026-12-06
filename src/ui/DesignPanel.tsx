import { useEffect, useRef, useState } from "react";
import { validateProject, type Project } from "../domain/project.js";
import {
  withTemplate,
  withCover,
  withInstitution,
} from "../templates/selection.js";
import { readLogo } from "../transfer/logo.js";
import InstitutionField from "./InstitutionField.js";
import AppearancePicker from "./AppearancePicker.js";
import { Icon } from "./Icons.js";
export default function DesignPanel({
  project,
  onChange,
  onClose,
}: {
  project: Project;
  onChange: (project: Project) => void;
  onClose: () => void;
}) {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Read the latest project after decoding; a pending logo must never replace newer edits.
  const latest = useRef(project);
  latest.current = project;
  async function load(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    setError("");
    try {
      const logo = await readLogo(file);
      if (!mounted.current) return;
      onChange(
        validateProject({
          ...latest.current,
          cover: { ...latest.current.cover, logo },
        }),
      );
    } catch (e) {
      if (!mounted.current) return;
      setError(
        e instanceof Error ? e.message : "No se ha podido cargar el logotipo.",
      );
    } finally {
      if (mounted.current) setLoading(false);
    }
  }
  return (
    <aside
      className="cover-panel design-panel"
      aria-label="Universidad y diseño"
    >
      <div className="panel-heading">
        <div className="panel-title-row">
          <span className="eyebrow">PRESENTACIÓN</span>
          <button
            className="icon-button"
            aria-label="Cerrar panel de diseño"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <h2>Universidad y diseño</h2>
        <p>Elige el estilo de tu memoria. Tu texto permanece intacto.</p>
      </div>
      <InstitutionField
        value={project.institutionId}
        onChange={(id) => onChange(withInstitution(project, id))}
      />
      <AppearancePicker
        value={project.presentation}
        onTemplate={(id) => onChange(withTemplate(project, id))}
        onCover={(id) => onChange(withCover(project, id))}
      />
      <div className="logo-upload">
        <h3>Logotipo de portada</h3>
        <p>
          Utiliza un archivo cuyo uso tengas autorizado. Se guardará en este
          dispositivo.
        </p>
        {project.cover.logo ? (
          <div className="logo-preview">
            <img
              src={project.cover.logo.dataUrl}
              alt="Logotipo de portada cargado"
            />
            <span>{project.cover.logo.name}</span>
            <button
              className="text-button danger-text"
              onClick={() =>
                onChange({
                  ...project,
                  cover: { ...project.cover, logo: null },
                })
              }
            >
              Quitar logotipo
            </button>
          </div>
        ) : (
          <p className="no-logo">Sin logotipo</p>
        )}
        <button
          className="button secondary"
          disabled={loading}
          onClick={() => input.current?.click()}
        >
          <Icon name="upload" size={15} />
          {loading
            ? "Preparando imagen…"
            : project.cover.logo
              ? "Sustituir logotipo"
              : "Cargar logotipo"}
        </button>
        <input
          ref={input}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Archivo de logotipo"
          onChange={(e) => {
            void load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <small>PNG, JPEG o WebP · Hasta 5 MB</small>
        {error ? (
          <p role="alert" className="notice error">
            {error}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
