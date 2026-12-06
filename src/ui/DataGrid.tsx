import { useState } from "react";
import { parseDelimited } from "../academic/delimited.js";
export function DataImport({
  onImport,
}: {
  onImport: (rows: string[][], header: boolean) => void;
}) {
  const [source, setSource] = useState(""),
    [separator, setSeparator] = useState(";"),
    [header, setHeader] = useState(true),
    [preview, setPreview] = useState<string[][] | null>(null),
    [error, setError] = useState("");
  function prepare(text = source, sep = separator) {
    try {
      setPreview(parseDelimited(text, sep));
      setError("");
    } catch (e) {
      setPreview(null);
      setError(
        e instanceof Error ? e.message : "No se han podido leer los datos.",
      );
    }
  }
  return (
    <details className="data-import">
      <summary>Importar desde Excel o CSV</summary>
      <div className="data-import-body">
        <p>
          Pega las celdas copiadas o elige un archivo. Los datos se importan
          como texto, sin ejecutar fórmulas, y puedes revisarlos antes de
          usarlos.
        </p>
        <label className="field">
          Archivo CSV o TSV
          <input
            type="file"
            accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 400_000)
                  throw Error("El archivo supera 400 kB.");
                const text = new TextDecoder("utf-8", { fatal: true }).decode(
                  await file.arrayBuffer(),
                );
                // Detecta el separador más probable de la primera línea.
                const first = text.split("\n", 1)[0] ?? "";
                const sep = first.includes("\t")
                  ? "\t"
                  : first.split(";").length >= first.split(",").length
                    ? ";"
                    : ",";
                setSource(text);
                setSeparator(sep);
                prepare(text, sep);
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "No se puede leer como UTF-8.",
                );
              }
              e.target.value = "";
            }}
          />
        </label>
        <label className="field">
          Datos pegados
          <textarea
            aria-label="Datos pegados"
            value={source}
            maxLength={400000}
            rows={3}
            onChange={(e) => {
              setSource(e.target.value);
              setPreview(null);
            }}
            onPaste={(e) => {
              // Excel copia con tabuladores: se prepara la vista al momento.
              const text = e.clipboardData.getData("text/plain");
              if (!text.includes("\t")) return;
              e.preventDefault();
              setSource(text);
              setSeparator("\t");
              prepare(text, "\t");
            }}
            placeholder="Pega aquí las celdas copiadas de Excel"
          />
        </label>
        <label className="field">
          Separador
          <select
            aria-label="Separador"
            value={separator}
            onChange={(e) => {
              setSeparator(e.target.value);
              setPreview(null);
            }}
          >
            <option value=";">Punto y coma</option>
            <option value=",">Coma</option>
            <option value={"\t"}>Tabulador (Excel)</option>
          </select>
        </label>
        <label className="check-field">
          <input
            type="checkbox"
            checked={header}
            onChange={(e) => setHeader(e.target.checked)}
          />
          Primera fila como encabezado
        </label>
        <button
          type="button"
          className="button secondary"
          onClick={() => prepare()}
        >
          Preparar vista previa
        </button>
        {error ? (
          <p role="alert" className="notice error">
            {error}
          </p>
        ) : null}
        {preview ? (
          <div className="import-preview">
            <p>
              {preview.length} filas × {preview[0]!.length} columnas · vista de
              las primeras 8 filas
            </p>
            <table>
              <tbody>
                {preview.slice(0, 8).map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                onImport(preview, header);
                setPreview(null);
              }}
            >
              Usar estos datos
            </button>
          </div>
        ) : null}
      </div>
    </details>
  );
}
export function DataGrid({
  value,
  onChange,
  maxColumns = 12,
  columnLabel = (j) => `Col. ${j + 1}`,
}: {
  value: string[][];
  onChange: (v: string[][]) => void;
  maxColumns?: number;
  /** Nombre visible de cada columna (por ejemplo, «Sector» o «± error»). */
  columnLabel?: (index: number) => string;
}) {
  return (
    <div className="data-grid">
      <div className="grid-actions">
        <button
          type="button"
          className="button secondary"
          disabled={value.length >= 201}
          onClick={() =>
            onChange([
              ...value,
              Array.from({ length: value[0]!.length }, () => ""),
            ])
          }
        >
          Añadir fila
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={value[0]!.length >= maxColumns}
          onClick={() => onChange(value.map((r) => [...r, ""]))}
        >
          Añadir columna
        </button>
      </div>
      <div className="grid-scroll">
        <table>
          <thead>
            <tr>
              {value[0]!.map((_, j) => (
                <th key={j}>
                  {columnLabel(j)}
                  <button
                    type="button"
                    className="text-button danger-text"
                    aria-label={`Eliminar columna ${j + 1}`}
                    disabled={value[0]!.length <= 1}
                    onClick={() =>
                      onChange(value.map((r) => r.filter((_, k) => k !== j)))
                    }
                  >
                    Quitar
                  </button>
                </th>
              ))}
              <th>Fila</th>
            </tr>
          </thead>
          <tbody>
            {value.map((row, i) => (
              <tr key={i}>
                {row.map((v, j) => (
                  <td key={j}>
                    <textarea
                      aria-label={`Fila ${i + 1}, columna ${j + 1}`}
                      maxLength={2000}
                      value={v}
                      rows={2}
                      onChange={(e) =>
                        onChange(
                          value.map((r, k) =>
                            k === i
                              ? r.map((x, l) => (l === j ? e.target.value : x))
                              : r,
                          ),
                        )
                      }
                    />
                  </td>
                ))}
                <td>
                  <button
                    type="button"
                    className="text-button danger-text"
                    aria-label={`Eliminar fila ${i + 1}`}
                    disabled={value.length <= 1}
                    onClick={() => onChange(value.filter((_, k) => k !== i))}
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
