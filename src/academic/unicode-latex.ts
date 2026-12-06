/**
 * Convierte matemáticas escritas con símbolos de texto (copiadas de otra web,
 * de un chat o de un documento) en LaTeX que KaTeX y MathLive entienden.
 */
const SYMBOLS: Record<string, string> = {
  "−": "-", "–": "-", "‐": "-", "×": "\\times ", "·": "\\cdot ", "⋅": "\\cdot ",
  "÷": "\\div ", "≤": "\\le ", "⩽": "\\le ", "≥": "\\ge ", "⩾": "\\ge ",
  "≠": "\\ne ", "≈": "\\approx ", "≃": "\\simeq ", "≅": "\\cong ", "≡": "\\equiv ",
  "∝": "\\propto ", "±": "\\pm ", "∓": "\\mp ", "∞": "\\infty ", "∈": "\\in ",
  "∉": "\\notin ", "∋": "\\ni ", "⊂": "\\subset ", "⊆": "\\subseteq ",
  "⊄": "\\not\\subset ", "⊃": "\\supset ", "⊇": "\\supseteq ", "∪": "\\cup ",
  "∩": "\\cap ", "∖": "\\setminus ", "∅": "\\emptyset ", "∀": "\\forall ",
  "∃": "\\exists ", "∄": "\\nexists ", "¬": "\\neg ", "∧": "\\land ",
  "∨": "\\lor ", "→": "\\to ", "⟶": "\\to ", "←": "\\leftarrow ",
  "↔": "\\leftrightarrow ", "⇒": "\\Rightarrow ", "⟹": "\\Rightarrow ",
  "⇐": "\\Leftarrow ", "⇔": "\\Leftrightarrow ", "⟺": "\\Leftrightarrow ",
  "↦": "\\mapsto ", "∑": "\\sum ", "∏": "\\prod ", "∫": "\\int ", "∬": "\\iint ",
  "∮": "\\oint ", "√": "\\sqrt ", "∛": "\\sqrt[3]", "∂": "\\partial ",
  "∇": "\\nabla ", "∆": "\\Delta ", "°": "^{\\circ}", "∘": "\\circ ",
  "⊥": "\\perp ", "∥": "\\parallel ", "∠": "\\angle ", "…": "\\ldots ",
  "⋯": "\\cdots ", "′": "'", "″": "''", "⌊": "\\lfloor ", "⌋": "\\rfloor ",
  "⌈": "\\lceil ", "⌉": "\\rceil ", "⟨": "\\langle ", "⟩": "\\rangle ",
  "ℝ": "\\mathbb{R}", "ℕ": "\\mathbb{N}", "ℤ": "\\mathbb{Z}", "ℚ": "\\mathbb{Q}",
  "ℂ": "\\mathbb{C}", "ℙ": "\\mathbb{P}", "ℵ": "\\aleph ", "ℓ": "\\ell ",
  "α": "\\alpha ", "β": "\\beta ", "γ": "\\gamma ", "δ": "\\delta ",
  "ε": "\\varepsilon ", "ϵ": "\\epsilon ", "ζ": "\\zeta ", "η": "\\eta ",
  "θ": "\\theta ", "ϑ": "\\vartheta ", "ι": "\\iota ", "κ": "\\kappa ",
  "λ": "\\lambda ", "μ": "\\mu ", "ν": "\\nu ", "ξ": "\\xi ", "π": "\\pi ",
  "ρ": "\\rho ", "σ": "\\sigma ", "ς": "\\varsigma ", "τ": "\\tau ",
  "υ": "\\upsilon ", "φ": "\\varphi ", "ϕ": "\\phi ", "χ": "\\chi ", "ψ": "\\psi ",
  "ω": "\\omega ", "Γ": "\\Gamma ", "Δ": "\\Delta ", "Θ": "\\Theta ",
  "Λ": "\\Lambda ", "Ξ": "\\Xi ", "Π": "\\Pi ", "Σ": "\\Sigma ", "Φ": "\\Phi ",
  "Ψ": "\\Psi ", "Ω": "\\Omega ",
};
const SUP: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6",
  "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-", "⁼": "=", "⁽": "(",
  "⁾": ")", "ⁿ": "n", "ⁱ": "i",
};
const SUB: Record<string, string> = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6",
  "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "-", "₌": "=", "₍": "(",
  "₎": ")", "ₙ": "n", "ᵢ": "i",
};
/** Sustituye los símbolos de texto por sus órdenes LaTeX. */
export function unicodeToLatex(input: string): string {
  let out = "";
  const chars = [...input.normalize("NFC")];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i]!;
    if (SUP[c] || SUB[c]) {
      const table = SUP[c] ? SUP : SUB;
      let group = "";
      while (i < chars.length && table[chars[i]!]) group += table[chars[i++]!];
      i--;
      out += `${table === SUP ? "^" : "_"}{${group}}`;
    } else if (c === " " || c === " " || c === " ") out += " ";
    else out += SYMBOLS[c] ?? c;
  }
  return out.replace(/ +(?=[)}\]^_,])/g, "").replace(/ {2,}/g, " ").trim();
}
/**
 * Convierte una expresión escrita como texto: símbolos y fracciones con barra
 * («(x − 3)/(−1)», «2/3») en `\frac{…}{…}`.
 */
export function textToLatex(input: string): string {
  // Las llaves escritas como texto son de conjunto, no de agrupación.
  const latex = unicodeToLatex(input.replace(/[{}]/g, (b) => `\\${b}`));
  // Operandos: grupo entre paréntesis equilibrados o número/letras/órdenes.
  const operand = String.raw`(\((?:[^()]|\([^()]*\))*\)|\\?[A-Za-z0-9.]+(?:\^\{[^}]*\})?)`;
  const fraction = new RegExp(`${operand}\\s*/\\s*${operand}`, "g");
  const strip = (s: string) =>
    s.startsWith("(") && s.endsWith(")") ? s.slice(1, -1).trim() : s;
  let previous = "";
  let result = latex;
  // Varias pasadas para fracciones encadenadas o anidadas.
  for (let i = 0; i < 4 && previous !== result; i++) {
    previous = result;
    result = result.replace(
      fraction,
      (_, a: string, b: string) => `\\frac{${strip(a)}}{${strip(b)}}`,
    );
  }
  return result;
}
/**
 * ¿Parece una línea de matemáticas y no texto? Sin palabras de tres letras o
 * más (salvo funciones habituales) y con algún operador o relación.
 */
export function looksLikeMath(line: string): boolean {
  const text = line.trim();
  if (!text || text.length > 200) return false;
  const words = text.match(/\p{L}{3,}/gu) ?? [];
  const functions = /^(sin|cos|tan|sen|log|ln|exp|lim|max|min|mod|arc\w*)$/i;
  if (words.some((w) => !functions.test(w))) return false;
  return /[=<>≤≥≠≈±×÷√∞∑∫∈∉⊂⊆∪∩∖^/⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉−]/u.test(text);
}
