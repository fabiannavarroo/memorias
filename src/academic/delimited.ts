import { gridValue } from "./data.js";
/** CSV/TSV parser: quoting, doubled quotes, embedded line breaks, no evaluation or guessing. */
export function parseDelimited(source: string, separator: string): string[][] {
  if (source.length > 400_000 || !["\t", ",", ";"].includes(separator))
    throw Error("Archivo demasiado grande o separador no compatible.");
  const s = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else cell += c;
      continue;
    }
    if (c === separator || c === "\n") {
      row.push(cell);
      cell = "";
      closed = false;
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
      continue;
    }
    if (closed)
      throw Error(
        "Hay texto después de cerrar una celda entre comillas. Revisa el CSV.",
      );
    if (c === '"') {
      if (cell) throw Error("Comillas dentro de una celda sin delimitar.");
      quoted = true;
    } else cell += c;
  }
  if (quoted) throw Error("Hay comillas sin cerrar en el archivo.");
  if (cell || row.length || closed || !rows.length) {
    row.push(cell);
    rows.push(row);
  }
  return gridValue(rows);
}
export function pastedGrid(plain: string, html: string): string[][] | null {
  if (plain.includes("\t")) return parseDelimited(plain, "\t");
  if (!/<table[\s>]/i.test(html)) return null;
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content
    .querySelectorAll("script,style,img,svg,iframe,object")
    .forEach((e) => e.remove());
  const table = template.content.querySelector("table");
  if (!table) return null;
  if (
    table.querySelector("table") ||
    table.querySelector(
      '[rowspan]:not([rowspan="1"]),[colspan]:not([colspan="1"])',
    )
  )
    throw Error(
      "La tabla pegada contiene celdas combinadas. Descombínalas antes de pegar para conservar la estructura.",
    );
  return gridValue(
    [...table.rows].map((r) => [...r.cells].map((c) => c.textContent ?? "")),
  );
}
