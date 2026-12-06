import {
  TEMPLATES,
  COVERS,
  type Presentation,
  type TemplateId,
  type CoverId,
} from "../templates/catalog.js";
interface Props {
  value: Presentation;
  onTemplate: (id: TemplateId) => void;
  onCover: (id: CoverId) => void;
  compact?: boolean;
}
export default function AppearancePicker({
  value,
  onTemplate,
  onCover,
  compact = false,
}: Props) {
  return (
    <div className={`appearance-picker ${compact ? "compact" : ""}`}>
      <fieldset>
        <legend>Plantilla del documento</legend>
        <div className="template-options">
          {TEMPLATES.map((t) => (
            <button
              type="button"
              key={t.id}
              className={`template-option document-theme ${value.templateId === t.id ? "chosen" : ""}`}
              data-template={t.id}
              aria-pressed={value.templateId === t.id}
              aria-label={`Usar plantilla ${t.name}`}
              onClick={() => onTemplate(t.id)}
            >
              <span className="template-sample" aria-hidden="true">
                <strong>Aa</strong>
                <i />
                <i />
                <i />
              </span>
              <span>
                <strong>{t.name}</strong>
                {!compact ? <small>{t.description}</small> : null}
              </span>
              {value.templateId === t.id ? (
                <span className="choice-check" aria-hidden="true">
                  ✓
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Diseño de portada</legend>
        <div className="cover-options">
          {COVERS.map((c) => (
            <button
              type="button"
              key={c.id}
              className={`cover-option ${value.coverId === c.id ? "chosen" : ""}`}
              aria-label={`Usar portada ${c.name}`}
              aria-pressed={value.coverId === c.id}
              onClick={() => onCover(c.id)}
            >
              <span
                className={`cover-swatch swatch-${c.id}`}
                aria-hidden="true"
              >
                <i />
                <strong />
                <em />
                <small />
              </span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <p className="appearance-note">
        Diseños propios, sin aprobación oficial. Cambiar el diseño conserva todo
        el contenido.
      </p>
    </div>
  );
}
