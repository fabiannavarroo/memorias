import { useEffect, useState, type CSSProperties } from "react";
import type { Project } from "../domain/project.js";
import {
  COLOR_LABELS,
  FONTS,
  NUMBER_RULES,
  PALETTES,
  resolveStyle,
  styleVariables,
  type DocumentStyle,
  type ColorKey,
} from "../templates/style.js";
import { styleRepository, type SavedStyle } from "../persistence/styles.js";
import { Icon } from "./Icons.js";
const labels: Record<keyof typeof NUMBER_RULES, string> = {
  bodySizePt: "Texto (pt)",
  h1SizePt: "Título principal (pt)",
  h2SizePt: "Subtítulo (pt)",
  h3SizePt: "Título de nivel 3 (pt)",
  lineHeight: "Interlineado",
  paragraphGapPt: "Entre párrafos (pt)",
  sectionGapPt: "Antes de apartados (pt)",
  indentMm: "Sangría (mm)",
  marginTopMm: "Superior (mm)",
  marginRightMm: "Derecho (mm)",
  marginBottomMm: "Inferior (mm)",
  marginLeftMm: "Izquierdo (mm)",
  numberStart: "Empezar en",
};
function ColorField({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (s: string) => void;
}) {
  const [hex, setHex] = useState(value);
  useEffect(() => setHex(value), [value]);
  const valid = /^#[a-f\d]{6}$/i.test(hex);
  return (
    <label className="color-field">
      <span>{name}</span>
      <div>
        <input
          type="color"
          aria-label={`Elegir color: ${name}`}
          value={value}
          onChange={(e) => {
            setHex(e.target.value);
            onChange(e.target.value);
          }}
        />
        <input
          aria-label={`Hexadecimal: ${name}`}
          value={hex}
          maxLength={7}
          aria-invalid={!valid}
          spellCheck={false}
          onChange={(e) => {
            setHex(e.target.value);
            if (/^#[a-f\d]{6}$/i.test(e.target.value)) onChange(e.target.value);
          }}
          onBlur={() => {
            if (!valid) setHex(value);
          }}
        />
      </div>
    </label>
  );
}
function MeasureField({
  name,
  value,
  min,
  max,
  step,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const valid =
    draft !== "" &&
    Number.isFinite(Number(draft)) &&
    Number(draft) >= min &&
    Number(draft) <= max &&
    (step !== 1 || Number.isInteger(Number(draft)));
  return (
    <label>
      {name}
      <input
        type="number"
        value={draft}
        min={min}
        max={max}
        step={step}
        aria-invalid={!valid}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number(e.target.value);
          if (
            e.target.value !== "" &&
            Number.isFinite(n) &&
            n >= min &&
            n <= max &&
            (step !== 1 || Number.isInteger(n))
          )
            onChange(n);
        }}
        onBlur={() => {
          if (!valid) setDraft(String(value));
        }}
      />
    </label>
  );
}
export default function StylePanel({
  project,
  onChange,
  onClose,
}: {
  project: Project;
  onChange: (p: Project) => void;
  onClose: () => void;
}) {
  const s = resolveStyle(project.presentation);
  const [saved, setSaved] = useState<SavedStyle[]>([]),
    [name, setName] = useState(""),
    [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void styleRepository
      .list()
      .then((x) => {
        if (active) setSaved(x);
      })
      .catch(() => {
        if (active) setError("No se han podido leer los estilos guardados.");
      });
    return () => {
      active = false;
    };
  }, []);
  function patch(changes: Partial<DocumentStyle>) {
    onChange({
      ...project,
      presentation: {
        ...project.presentation,
        style: { ...project.presentation.style, ...changes },
      },
    });
  }
  function number(key: keyof typeof NUMBER_RULES) {
    const [min, max, step] = NUMBER_RULES[key];
    return (
      <MeasureField
        key={key}
        name={labels[key]}
        value={s[key]}
        min={min}
        max={max}
        step={step}
        onChange={(n) => patch({ [key]: n })}
      />
    );
  }
  async function action(run: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await run();
      setSaved(await styleRepository.list());
      setMessage(success);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se ha podido guardar el estilo.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside
      className="cover-panel style-panel"
      aria-label="Personalizar estilos"
    >
      <div className="panel-heading">
        <div className="panel-title-row">
          <span className="eyebrow">ESTILO DEL DOCUMENTO</span>
          <button
            className="icon-button"
            aria-label="Cerrar personalización"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <h2>Personalizar</h2>
        <p>
          Los cambios se guardan con tu documento. Consulta el PDF para
          comprobar las páginas finales.
        </p>
      </div>
      <details open>
        <summary>Colores</summary>
        <div className="palette-list">
          {PALETTES.map((p) => (
            <button
              key={p.name}
              className="palette-button"
              aria-label={`Paleta ${p.name}`}
              onClick={() =>
                patch({
                  coverColor: p.ink,
                  titleColor: p.ink,
                  subtitleColor: p.ink,
                  headerColor: p.ink,
                  footerColor: p.ink,
                  ruleColor: p.ink,
                  tableBorderColor: p.ink,
                  tableHeaderColor: p.light,
                  captionColor: p.ink,
                  linkColor: p.ink,
                  highlightColor: p.ink,
                })
              }
            >
              <i style={{ background: p.ink }} />
              {p.name}
            </button>
          ))}
        </div>
        {Object.entries(COLOR_LABELS).map(([k, label]) => (
          <ColorField
            key={k}
            name={label}
            value={s[k as ColorKey]}
            onChange={(v) => patch({ [k]: v })}
          />
        ))}
      </details>
      <details>
        <summary>Tipografía y espaciado</summary>
        <div className="style-fields">
          {(
            [
              ["bodyFont", "Fuente del cuerpo"],
              ["headingFont", "Fuente de títulos"],
              ["tableFont", "Fuente de tablas"],
              ["captionFont", "Fuente de pies de figura"],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              {label}
              <select
                aria-label={label}
                value={s[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              >
                {FONTS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          ))}
          <p className="field-note">
            Dos familias incluidas e incrustadas en PDF, sin descargas.
          </p>
          <div className="measure-grid">
            {(
              [
                "bodySizePt",
                "h1SizePt",
                "h2SizePt",
                "h3SizePt",
                "lineHeight",
                "paragraphGapPt",
                "sectionGapPt",
                "indentMm",
              ] as const
            ).map(number)}
          </div>
          <label>
            Alineación predeterminada
            <select
              aria-label="Alineación predeterminada"
              value={s.alignment}
              onChange={(e) =>
                patch({
                  alignment: e.target.value as DocumentStyle["alignment"],
                })
              }
            >
              <option value="justify">Justificada</option>
              <option value="left">Izquierda</option>
            </select>
          </label>
          <p className="field-note">
            Se mantienen las alineaciones que hayas aplicado a párrafos
            concretos.
          </p>
        </div>
      </details>
      <details>
        <summary>Página y márgenes</summary>
        <div className="style-fields">
          <label>
            Orientación A4
            <select
              aria-label="Orientación A4"
              value={s.orientation}
              onChange={(e) =>
                patch({
                  orientation: e.target.value as DocumentStyle["orientation"],
                })
              }
            >
              <option value="portrait">Vertical</option>
              <option value="landscape">Horizontal</option>
            </select>
          </label>
          <div className="measure-grid">
            {(
              [
                "marginTopMm",
                "marginRightMm",
                "marginBottomMm",
                "marginLeftMm",
              ] as const
            ).map(number)}
          </div>
        </div>
      </details>
      <details>
        <summary>Cabeceras, pies y numeración</summary>
        <div className="style-fields">
          <label className="check-field">
            <input
              type="checkbox"
              checked={s.headerEnabled}
              onChange={(e) => patch({ headerEnabled: e.target.checked })}
            />
            Mostrar cabecera
          </label>
          {(
            [
              ["headerLeft", "Cabecera izquierda", "Memoria académica"],
              [
                "headerRight",
                "Cabecera derecha",
                project.cover.institution.slice(0, 42),
              ],
              [
                "footerLeft",
                "Texto del pie",
                (project.cover.author || "").slice(0, 42),
              ],
            ] as const
          ).map(([k, label, placeholder]) => (
            <div key={k}>
              <label>
                {label}
                <input
                  aria-label={label}
                  maxLength={60}
                  value={s[k] ?? ""}
                  placeholder={placeholder}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
              <button
                className="text-button"
                onClick={() => patch({ [k]: null })}
              >
                Usar texto automático
              </button>
            </div>
          ))}
          <label className="check-field">
            <input
              type="checkbox"
              checked={s.footerEnabled}
              onChange={(e) => patch({ footerEnabled: e.target.checked })}
            />
            Mostrar texto y línea del pie
          </label>
          <label>
            Posición del número
            <select
              aria-label="Posición del número"
              value={s.numberPosition}
              onChange={(e) =>
                patch({
                  numberPosition: e.target
                    .value as DocumentStyle["numberPosition"],
                })
              }
            >
              <option value="none">Sin numeración</option>
              <option value="left">Izquierda</option>
              <option value="center">Centro</option>
              <option value="right">Derecha</option>
            </select>
          </label>
          {number("numberStart")}
          <label className="check-field">
            <input
              type="checkbox"
              checked={s.firstPageUnnumbered}
              onChange={(e) => patch({ firstPageUnnumbered: e.target.checked })}
            />
            Portada sin número
          </label>
          <p className="field-note">
            Las cabeceras se omiten en la portada. El número es independiente
            del texto del pie.
          </p>
        </div>
      </details>
      <details>
        <summary>Estilo de tablas y figuras</summary>
        <div className="style-fields">
          <label>
            Estilo de tabla
            <select
              aria-label="Estilo de tabla"
              value={s.tableStyle}
              onChange={(e) =>
                patch({
                  tableStyle: e.target.value as DocumentStyle["tableStyle"],
                })
              }
            >
              <option value="academic">Académico</option>
              <option value="grid">Cuadrícula</option>
              <option value="striped">Filas alternas</option>
            </select>
          </label>
          <div
            className="style-sample document-theme"
            data-template={project.presentation.templateId}
            data-table-style={s.tableStyle}
            style={styleVariables(project.presentation) as CSSProperties}
          >
            <div className="document-body">
              <table>
                <caption>Muestra de estilo · datos ficticios</caption>
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Ejemplo A</td>
                    <td>12</td>
                  </tr>
                  <tr>
                    <td>Ejemplo B</td>
                    <td>24</td>
                  </tr>
                </tbody>
              </table>
              <figcaption>Figura de muestra · tipografía y color</figcaption>
            </div>
          </div>
          <p className="field-note">
            Esta muestra no se inserta en tu documento. La edición de tablas y
            figuras llegará en la fase 4.
          </p>
        </div>
      </details>
      <details>
        <summary>Mis estilos</summary>
        <div className="style-fields">
          <p className="field-note">
            Guarda una configuración para aplicarla a otros documentos de este
            navegador. Las copias del documento incluyen sus ajustes.
          </p>
          <label>
            Nombre del estilo
            <input
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            className="button secondary"
            disabled={busy || !name.trim()}
            onClick={() =>
              void action(async () => {
                const record = await styleRepository.create(
                  name,
                  project.presentation,
                );
                setSelected(record.id);
              }, "Estilo guardado en este dispositivo.")
            }
          >
            Guardar estilo actual
          </button>
          <label>
            Estilos guardados
            <select
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                const item = saved.find((x) => x.id === e.target.value);
                if (item) setName(item.name);
              }}
            >
              <option value="">Selecciona un estilo</option>
              {saved.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <div className="style-library-actions">
            <button
              className="button secondary"
              disabled={busy || !saved.some((x) => x.id === selected)}
              onClick={() => {
                const item = saved.find((x) => x.id === selected);
                if (item) {
                  onChange({
                    ...project,
                    presentation: {
                      ...project.presentation,
                      templateId: item.templateId,
                      style: { ...item.style },
                    },
                  });
                  setMessage("Estilo aplicado. El contenido se conserva.");
                }
              }}
            >
              Aplicar estilo
            </button>
            <button
              className="text-button"
              disabled={busy || !selected}
              onClick={() =>
                void action(
                  () => styleRepository.rename(selected, name),
                  "Estilo renombrado.",
                )
              }
            >
              Renombrar estilo
            </button>
            <button
              className="text-button"
              disabled={busy || !selected}
              onClick={() =>
                void action(
                  () => styleRepository.duplicate(selected),
                  "Estilo duplicado.",
                )
              }
            >
              Duplicar estilo
            </button>
            <button
              className="text-button danger-text"
              disabled={busy || !selected}
              onClick={() =>
                void action(async () => {
                  await styleRepository.remove(selected);
                  setSelected("");
                }, "Estilo eliminado. Los documentos conservan sus ajustes.")
              }
            >
              Eliminar estilo
            </button>
          </div>
        </div>
      </details>
      <button
        className="button secondary restore-style"
        onClick={() => {
          const { style: _, ...presentation } = project.presentation;
          onChange({ ...project, presentation });
          setMessage("Restaurados los valores de la plantilla.");
        }}
      >
        Restaurar valores de la plantilla
      </button>
      {error ? (
        <p role="alert" className="notice error">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="notice">
          {message}
        </p>
      ) : null}
    </aside>
  );
}
