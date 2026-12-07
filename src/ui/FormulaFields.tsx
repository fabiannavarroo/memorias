import { useEffect, useRef, useState } from "react";
import type { FormulaData } from "../academic/data.js";
import {
  sanitizeLatex,
  textToLatex,
  unicodeToLatex,
} from "../academic/unicode-latex.js";
/**
 * Parte de la API de MathLive que se usa. TypeScript resuelve los tipos de su
 * versión de servidor; el cliente carga la de navegador.
 */
interface MathfieldElement extends HTMLElement {
  value: string;
  getValue(format: "latex-without-placeholders"): string;
  setValue(value: string, options?: { silenceNotifications?: boolean }): void;
  insert(
    latex: string,
    options?: {
      selectionMode?: "placeholder";
      focus?: boolean;
      silenceNotifications?: boolean;
    },
  ): boolean;
}
interface MathLiveModule {
  MathfieldElement: {
    new (): MathfieldElement;
    fontsDirectory: string | null;
    soundsDirectory: string | null;
  };
}
/** Plantillas de MathLive: `#@` toma la selección y `#?` deja un hueco. */
const STRUCTURES = [
  ["Fracción", "\\frac{#@}{#?}"],
  ["Potencia", "#@^{#?}"],
  ["Subíndice", "#@_{#?}"],
  ["Raíz", "\\sqrt{#@}"],
  ["Raíz n-ésima", "\\sqrt[#?]{#@}"],
  ["Sumatorio", "\\sum_{#?}^{#?}#?"],
  ["Integral", "\\int_{#?}^{#?}#?\\,d#?"],
  ["Límite", "\\lim_{#?\\to #?}#?"],
  ["Derivada", "\\frac{d#?}{d#?}"],
  ["Vector", "\\vec{#@}"],
  ["Paréntesis", "\\left(#@\\right)"],
] as const;
const SYMBOLS = [
  ["α", "\\alpha"],
  ["β", "\\beta"],
  ["γ", "\\gamma"],
  ["δ", "\\delta"],
  ["θ", "\\theta"],
  ["λ", "\\lambda"],
  ["μ", "\\mu"],
  ["π", "\\pi"],
  ["σ", "\\sigma"],
  ["ω", "\\omega"],
  ["∞", "\\infty"],
  ["±", "\\pm"],
  ["×", "\\times"],
  ["≤", "\\le"],
  ["≥", "\\ge"],
  ["≠", "\\ne"],
  ["≈", "\\approx"],
  ["÷", "\\div"],
  ["·", "\\cdot"],
  ["∀", "\\forall"],
  ["∃", "\\exists"],
  ["∄", "\\nexists"],
  ["∈", "\\in"],
  ["∉", "\\notin"],
  ["⊂", "\\subset"],
  ["⊆", "\\subseteq"],
  ["∪", "\\cup"],
  ["∩", "\\cap"],
  ["∖", "\\setminus"],
  ["∅", "\\emptyset"],
  ["ℝ", "\\mathbb{R}"],
  ["ℕ", "\\mathbb{N}"],
  ["ℤ", "\\mathbb{Z}"],
  ["ℚ", "\\mathbb{Q}"],
  ["ℂ", "\\mathbb{C}"],
  ["→", "\\to"],
  ["⇒", "\\Rightarrow"],
  ["⇔", "\\Leftrightarrow"],
  ["¬", "\\neg"],
  ["∧", "\\land"],
  ["∨", "\\lor"],
  ["∂", "\\partial"],
  ["∇", "\\nabla"],
  ["°", "^{\\circ}"],
  ["Δ", "\\Delta"],
  ["Σ", "\\Sigma"],
  ["Ω", "\\Omega"],
  ["φ", "\\varphi"],
  ["ε", "\\varepsilon"],
  ["ρ", "\\rho"],
  ["τ", "\\tau"],
] as const;
const MATRICES = [
  ["pmatrix", "( )"],
  ["bmatrix", "[ ]"],
  ["vmatrix", "| |"],
  ["matrix", "Sin delimitadores"],
] as const;
const MAX_SIZE = 10;
const size = (value: number) =>
  Math.min(MAX_SIZE, Math.max(1, Math.round(value) || 1));
/** Sin campo visual, los huecos de las plantillas se quedan vacíos. */
const plain = (template: string) =>
  template.replaceAll("#@", "").replaceAll("#?", "");
export default function FormulaFields({
  data,
  onChange,
}: {
  data: FormulaData;
  onChange: (v: FormulaData) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const latest = useRef({ data, onChange });
  latest.current = { data, onChange };
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [rows, setRows] = useState(2),
    [cols, setCols] = useState(2),
    [matrix, setMatrix] = useState<(typeof MATRICES)[number][0]>("pmatrix");
  // Toda edición guarda solo LaTeX: la antigua estructura deja de aplicarse.
  const emit = (latex: string, clean = true) =>
    latest.current.onChange({
      kind: "formula",
      display: latest.current.data.display,
      // El menú de MathLive permite colores; aquí no se admiten.
      latex: clean ? sanitizeLatex(latex) : latex,
    });
  const read = (mf: MathfieldElement) =>
    mf.getValue("latex-without-placeholders");
  useEffect(() => {
    let active = true,
      created: MathfieldElement | null = null;
    import("mathlive")
      .then((module) => {
        const { MathfieldElement } = module as unknown as MathLiveModule;
        if (!active || !host.current) return;
        // Sin red: usa las fuentes de KaTeX ya cargadas y no reproduce sonidos.
        MathfieldElement.fontsDirectory = null;
        MathfieldElement.soundsDirectory = null;
        const mf = new MathfieldElement();
        mf.setAttribute("aria-label", "Fórmula visual");
        mf.className = "math-visual";
        mf.value = latest.current.data.latex;
        mf.addEventListener("input", () => emit(read(mf)));
        // Texto pegado de otro sitio (−∞, x², ≤, ℝ…): se inserta como LaTeX.
        mf.addEventListener(
          "paste",
          (event) => {
            const text = (event as ClipboardEvent).clipboardData?.getData(
              "text/plain",
            );
            if (!text || !/[^\x00-\x7f]|\//.test(text)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            mf.insert(textToLatex(text), { focus: true });
            emit(read(mf));
          },
          true,
        );
        host.current.append(mf);
        created = mf;
        field.current = mf;
        setStatus("ready");
        mf.focus();
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
      created?.remove();
      field.current = null;
    };
  }, []);
  // El campo LaTeX y los botones también actualizan la vista visual.
  useEffect(() => {
    const mf = field.current;
    if (mf && read(mf) !== data.latex)
      mf.setValue(data.latex, { silenceNotifications: true });
  }, [data.latex, status]);
  function insert(template: string) {
    const mf = field.current;
    if (!mf) {
      emit(`${data.latex} ${plain(template)}`.trim());
      return;
    }
    mf.insert(template, {
      selectionMode: "placeholder",
      focus: true,
      silenceNotifications: true,
    });
    emit(read(mf));
  }
  function matrixTemplate() {
    const row = Array.from({ length: cols }, () => "#?").join("&");
    const body = Array.from({ length: rows }, () => row).join("\\\\");
    return `\\begin{${matrix}}${body}\\end{${matrix}}`;
  }
  return (
    <>
      <div className="field">
        <span>Fórmula</span>
        <div ref={host} className="math-visual-host" />
        {status === "loading" ? (
          <small role="status">Cargando el editor visual…</small>
        ) : status === "error" ? (
          <small role="alert">
            No se ha podido cargar el editor visual. Puedes escribir la fórmula
            en LaTeX.
          </small>
        ) : (
          <small>
            Escribe como en una calculadora: «/» crea una fracción y «^» un
            exponente.
          </small>
        )}
      </div>
      <div className="math-structures" role="group" aria-label="Estructuras">
        {STRUCTURES.map(([label, template]) => (
          <button
            type="button"
            className="button secondary"
            key={label}
            onClick={() => insert(template)}
          >
            {label}
          </button>
        ))}
      </div>
      <fieldset className="math-matrix">
        <legend>Matriz</legend>
        <label className="field compact">
          Filas
          <input
            type="number"
            min={1}
            max={MAX_SIZE}
            value={rows}
            onChange={(e) => setRows(size(Number(e.target.value)))}
          />
        </label>
        <label className="field compact">
          Columnas
          <input
            type="number"
            min={1}
            max={MAX_SIZE}
            value={cols}
            onChange={(e) => setCols(size(Number(e.target.value)))}
          />
        </label>
        <label className="field compact">
          Delimitadores
          <select
            value={matrix}
            onChange={(e) =>
              setMatrix(e.target.value as (typeof MATRICES)[number][0])
            }
          >
            {MATRICES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button secondary"
          onClick={() => insert(matrixTemplate())}
        >
          Insertar matriz {rows} × {cols}
        </button>
      </fieldset>
      <div className="math-symbols" role="group" aria-label="Símbolos">
        {SYMBOLS.map(([label, latex]) => (
          <button
            type="button"
            className="button secondary"
            key={label}
            aria-label={`Añadir símbolo ${label}`}
            onClick={() => insert(latex)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="check-field">
        <input
          type="checkbox"
          checked={data.display}
          onChange={(e) => onChange({ ...data, display: e.target.checked })}
        />
        Fórmula independiente (desmarca para insertar en línea)
      </label>
      <label className="field">
        Expresión LaTeX
        <textarea
          rows={3}
          maxLength={3000}
          spellCheck={false}
          value={data.latex}
          onChange={(e) =>
            emit(
              /[^\x00-\x7f]/.test(e.target.value)
                ? unicodeToLatex(e.target.value)
                : e.target.value,
              // Lo que se escribe a mano no se toca; si no vale, se avisa.
              false,
            )
          }
        />
      </label>
    </>
  );
}
