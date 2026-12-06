/**
 * Reparte un texto entre la fuente del documento y las de respaldo para que los
 * símbolos copiados de otros sitios (≤, ∞, ∪, ℝ, x⁴…) se vean en el PDF de la
 * web en lugar de una caja vacía.
 */
export interface SymbolRun {
  text: string;
  /** Fuente que dibuja el tramo; null = la del documento. */
  font: string | null;
  sup?: boolean;
  sub?: boolean;
}
const SUPERSCRIPT: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6",
  "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "−", "⁼": "=", "⁽": "(",
  "⁾": ")", "ⁿ": "n", "ⁱ": "i",
};
const SUBSCRIPT: Record<string, string> = {
  "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6",
  "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "−", "₌": "=", "₍": "(",
  "₎": ")",
};
/** Letras de pizarra: la fuente AMS las dibuja en las mayúsculas normales. */
const DOUBLE_STRUCK: Record<string, string> = {
  "ℝ": "R", "ℕ": "N", "ℤ": "Z", "ℚ": "Q", "ℂ": "C", "ℙ": "P", "ℍ": "H",
};
export function symbolRuns(
  text: string,
  has: (font: string | null, codePoint: number) => boolean,
  symbolFont: string,
  doubleStruck: string,
): SymbolRun[] {
  const runs: SymbolRun[] = [];
  const push = (run: SymbolRun) => {
    const last = runs.at(-1);
    if (
      last &&
      last.font === run.font &&
      last.sup === run.sup &&
      last.sub === run.sub
    )
      last.text += run.text;
    else runs.push(run);
  };
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    if (has(null, cp)) push({ text: char, font: null });
    else if (SUPERSCRIPT[char]) {
      const base = SUPERSCRIPT[char]!;
      push({ text: base, font: has(null, base.codePointAt(0)!) ? null : symbolFont, sup: true });
    } else if (SUBSCRIPT[char]) {
      const base = SUBSCRIPT[char]!;
      push({ text: base, font: has(null, base.codePointAt(0)!) ? null : symbolFont, sub: true });
    } else if (DOUBLE_STRUCK[char]) push({ text: DOUBLE_STRUCK[char]!, font: doubleStruck });
    else if (has(symbolFont, cp)) push({ text: char, font: symbolFont });
    else if (has(doubleStruck, cp)) push({ text: char, font: doubleStruck });
    else push({ text: char, font: null });
  }
  return runs;
}
