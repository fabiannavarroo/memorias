import FormulaFields from "./FormulaFields.js";
import { useState, useMemo, useRef, type FormEvent } from "react";
import type { RichNode } from "../domain/project.js";
import {
  KIND_LABELS,
  isErrorChart,
  isPieChart,
  newAcademic,
  equalWidths,
  validateAcademic,
  type AcademicKind,
  type AcademicData,
  type TableData,
  type ChartData,
  type ImageData,
} from "../academic/data.js";
import { academicHtml } from "../academic/render.js";
import { readLogo } from "../transfer/logo.js";
import { Modal } from "./Modal.js";
import { DataGrid, DataImport } from "./DataGrid.js";
function TableFields({
  data,
  onChange,
}: {
  data: TableData;
  onChange: (v: TableData) => void;
}) {
  const cells = (v: string[][]) =>
    onChange({
      ...data,
      cells: v,
      widths:
        v[0]!.length === data.widths.length
          ? data.widths
          : equalWidths(v[0]!.length),
      aligns: v[0]!.map((_, i) => data.aligns[i] ?? "left"),
    });
  return (
    <>
      <DataImport
        onImport={(v, header) =>
          onChange({
            ...data,
            cells: v,
            header,
            widths: equalWidths(v[0]!.length),
            aligns: v[0]!.map(() => "left"),
          })
        }
      />
      <label className="field">
        Título de tabla
        <input
          maxLength={500}
          value={data.title}
          onChange={(e) => onChange({ ...data, title: e.target.value })}
        />
      </label>
      <label className="field">
        Nota al pie de tabla
        <input
          maxLength={500}
          value={data.caption}
          onChange={(e) => onChange({ ...data, caption: e.target.value })}
        />
      </label>
      <label className="check-field">
        <input
          type="checkbox"
          checked={data.header}
          onChange={(e) => onChange({ ...data, header: e.target.checked })}
        />
        Repetir primera fila como encabezado en cada página
      </label>
      <DataGrid value={data.cells} onChange={cells} />
      <details>
        <summary>Anchos y alineación de columnas</summary>
        <p>
          Los porcentajes deben sumar 100. Al añadir o quitar columnas se
          reparten por igual.
        </p>
        {data.widths.map((w, i) => (
          <div className="academic-fields" key={i}>
            <label className="field">
              Ancho columna {i + 1} (%)
              <input
                type="number"
                min={1}
                max={100}
                step="any"
                value={w}
                onChange={(e) =>
                  onChange({
                    ...data,
                    widths: data.widths.map((x, j) =>
                      j === i ? Number(e.target.value) : x,
                    ),
                  })
                }
              />
            </label>
            <label className="field">
              Alineación columna {i + 1}
              <select
                aria-label={`Alineación columna ${i + 1}`}
                value={data.aligns[i]}
                onChange={(e) =>
                  onChange({
                    ...data,
                    aligns: data.aligns.map((x, j) =>
                      j === i
                        ? (e.target.value as "left" | "center" | "right")
                        : x,
                    ),
                  })
                }
              >
                <option value="left">Izquierda</option>
                <option value="center">Centro</option>
                <option value="right">Derecha</option>
              </select>
            </label>
          </div>
        ))}
      </details>
    </>
  );
}
function ChartFields({
  data,
  onChange,
  tables,
}: {
  data: ChartData;
  onChange: (v: ChartData) => void;
  tables: TableData[];
}) {
  const grid = (v: string[][]) =>
    onChange({
      ...data,
      data: v,
      colors: v[0]!
        .slice(1)
        .map(
          (_, i) =>
            data.colors[i] ??
            ["#233f66", "#74283e", "#286155", "#613f83"][i % 4]!,
        ),
    });
  return (
    <>
      <DataImport
        onImport={(v, header) =>
          grid(
            header ? v : [v[0]!.map((_, i) => (i ? `Serie ${i}` : "X")), ...v],
          )
        }
      />
      {tables.length ? (
        <label className="field">
          Copiar datos de una tabla
          <select
            aria-label="Copiar datos de una tabla"
            value=""
            onChange={(e) => {
              const t = tables[Number(e.target.value)];
              if (t)
                grid(
                  t.header
                    ? t.cells
                    : [
                        t.cells[0]!.map((_, i) => (i ? `Serie ${i}` : "X")),
                        ...t.cells,
                      ],
                );
            }}
          >
            <option value="">
              Selecciona una tabla (se copia, sin vincular)
            </option>
            {tables.map((t, i) => (
              <option key={i} value={i}>
                {t.title || `Tabla ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <fieldset className="chart-types">
        <legend>Tipo de gráfica</legend>
        <div role="radiogroup" aria-label="Tipo de gráfica">
          {CHART_KINDS.map(([type, label, icon]) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={data.chartType === type}
              className="chart-type"
              onClick={() => onChange(switchChart(data, type))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={icon} />
              </svg>
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="chart-hint">{CHART_HINTS[chartGroup(data.chartType)]}</p>
      <DataGrid
        maxColumns={5}
        value={data.data}
        onChange={grid}
        columnLabel={(j) => columnName(data, j)}
      />
      <div className="academic-fields">
        {(
          [
            ["title", "Título de gráfica"],
            ["caption", "Pie de gráfica"],
            ...(isPieChart(data.chartType)
              ? []
              : ([
                  ["xLabel", "Nombre del eje X"],
                  ["yLabel", "Nombre del eje Y"],
                ] as const)),
          ] as const
        ).map(([k, label]) => (
          <label className="field" key={k}>
            {label}
            <input
              maxLength={
                k === "title"
                  ? 160
                  : k === "caption"
                    ? 500
                    : k.endsWith("Unit")
                      ? 30
                      : 60
              }
              value={data[k]}
              onChange={(e) => onChange({ ...data, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <details className="advanced-options">
        <summary>Opciones avanzadas</summary>
        <div className="academic-fields">
          <label className="field">
            Separador decimal
            <select
              aria-label="Separador decimal"
              value={data.decimal}
              onChange={(e) =>
                onChange({ ...data, decimal: e.target.value as "." | "," })
              }
            >
              <option value=".">Punto</option>
              <option value=",">Coma</option>
            </select>
          </label>
          {(
            [
              ["xUnit", "Unidad del eje X"],
              ["yUnit", "Unidad del eje Y"],
            ] as const
          ).map(([k, label]) => (
            <label className="field" key={k}>
              {label}
              <input
                maxLength={30}
                value={data[k]}
                onChange={(e) => onChange({ ...data, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="academic-fields" hidden={isPieChart(data.chartType)}>
          {(["xScale", "yScale"] as const).map((k) => (
            <label className="field" key={k}>
              Escala {k === "xScale" ? "X" : "Y"}
              <select
                aria-label={`Escala ${k === "xScale" ? "X" : "Y"}`}
                disabled={k === "xScale" && data.chartType !== "scatter"}
                value={data[k]}
                onChange={(e) => onChange({ ...data, [k]: e.target.value })}
              >
                <option value="value">Lineal</option>
                <option value="log">Logarítmica (valores positivos)</option>
              </select>
            </label>
          ))}
        </div>
        <label className="check-field">
          <input
            type="checkbox"
            checked={data.legend}
            onChange={(e) => onChange({ ...data, legend: e.target.checked })}
          />
          Mostrar leyenda
        </label>
        <div className="academic-fields">
          {data.colors.map((c, i) =>
            // Las columnas «±» y las que el quesito no usa no tienen color propio.
            (isErrorChart(data.chartType) && i % 2 === 1) ||
            (isPieChart(data.chartType) && i > 0) ? null : (
            <label className="field" key={i}>
              {isPieChart(data.chartType)
                ? "Color del primer sector"
                : `Color de ${data.data[0]![i + 1] || `la serie ${i + 1}`}`}
              <input
                aria-label={`Color serie ${i + 1}`}
                type="color"
                value={c}
                onChange={(e) =>
                  onChange({
                    ...data,
                    colors: data.colors.map((v, j) =>
                      j === i ? e.target.value : v,
                    ),
                  })
                }
              />
            </label>
            ),
          )}
        </div>
      </details>
    </>
  );
}
const PALETTE = ["#233f66", "#74283e", "#286155", "#613f83", "#b8860b"];
/** Tipos con su dibujo: líneas, áreas, barras, puntos, sectores y error. */
const CHART_KINDS: [ChartData["chartType"], string, string][] = [
  ["line", "Líneas", "M3 17l5-6 4 3 6-8 3 3"],
  ["area", "Área", "M3 19V14l5-5 4 3 6-6 3 2v11z"],
  ["bar", "Barras", "M4 20V10h4v10M10 20V5h4v15M16 20v-7h4v7"],
  ["barStacked", "Apiladas", "M5 20v-6h5v6M5 14V8h5v6M14 20v-9h5v9M14 11V5h5v6"],
  ["barHorizontal", "Horizontales", "M4 5h10v4H4M4 10h16v4H4M4 15h7v4H4"],
  ["scatter", "Dispersión", "M5 17h.01M8 12h.01M12 14h.01M15 8h.01M19 6h.01M10 9h.01"],
  ["pie", "Quesito", "M12 3a9 9 0 1 0 9 9h-9zM14 3.2V10h6.8A9 9 0 0 0 14 3.2"],
  ["doughnut", "Anillo", "M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0"],
  ["barError", "Barras con error", "M5 20v-8h4v8M15 20V9h4v11M7 12V8M5.5 8h3M17 9V4M15.5 4h3"],
  ["lineError", "Líneas con error", "M4 16l7-7 8 4M4 13v6M11 6v6M19 10v6M3 13h2M3 19h2M10 6h2M10 12h2M18 10h2M18 16h2"],
];
type ChartGroup = "series" | "scatter" | "pie" | "error";
const chartGroup = (t: ChartData["chartType"]): ChartGroup =>
  isPieChart(t) ? "pie" : isErrorChart(t) ? "error" : t === "scatter" ? "scatter" : "series";
const CHART_HINTS: Record<ChartGroup, string> = {
  series:
    "Primera columna: etiquetas del eje X (semanas, grupos…). Cada columna siguiente es una serie. Una celda vacía es un dato que falta, no un cero.",
  scatter:
    "Primera columna: el valor X de cada punto (número). Las siguientes: su valor Y. Las filas incompletas no se dibujan.",
  pie:
    "Cada fila es un sector: su nombre y su valor. Los porcentajes se calculan solos; solo se usa la primera columna de valores.",
  error:
    "Primera columna: etiquetas. Después, cada serie con su margen de error a la derecha (±). El margen se dibuja por encima y por debajo de cada valor.",
};
/** Datos de ejemplo de cada grupo, ficticios. */
const SAMPLES: Record<ChartGroup, Partial<ChartData>> = {
  series: {
    title: "Ejemplo con datos ficticios",
    xLabel: "Semana",
    yLabel: "Horas de estudio",
    decimal: ",",
    data: [
      ["Semana", "Grupo A", "Grupo B"],
      ["1", "4", "3"],
      ["2", "6", "5"],
      ["3", "5", "7"],
      ["4", "8", "6"],
    ],
  },
  scatter: {
    title: "Relación ficticia entre estudio y nota",
    xLabel: "Horas de estudio",
    yLabel: "Nota",
    decimal: ",",
    data: [
      ["Horas", "Nota"],
      ["1", "5"],
      ["2", "5,5"],
      ["3", "6,5"],
      ["4", "7"],
      ["5", "8,2"],
    ],
  },
  pie: {
    title: "Reparto ficticio del tiempo de estudio",
    xLabel: "",
    yLabel: "",
    decimal: ",",
    data: [
      ["Actividad", "Horas"],
      ["Lectura", "8"],
      ["Ejercicios", "6"],
      ["Repaso", "4"],
      ["Descanso", "2"],
    ],
  },
  error: {
    title: "Medidas ficticias con margen de error",
    xLabel: "Ensayo",
    yLabel: "Tiempo",
    decimal: ",",
    data: [
      ["Ensayo", "Grupo A", "± A", "Grupo B", "± B"],
      ["1", "4", "0,5", "3", "0,4"],
      ["2", "6", "0,8", "5", "0,6"],
      ["3", "5", "0,4", "7", "1"],
    ],
  },
};
const colorsFor = (rows: string[][], previous: string[] = [], error = false) =>
  rows[0]!
    .slice(1)
    .map(
      (_, i) =>
        previous[i] ??
        // Con error, las columnas «±» no se pintan: el color sigue a la serie.
        (error
          ? i % 2
            ? "#9ca3af"
            : PALETTE[(i / 2) % PALETTE.length]!
          : PALETTE[i % PALETTE.length]!),
    );
const sameData = (a: string[][], b: string[][] | undefined) =>
  JSON.stringify(a) === JSON.stringify(b);
/**
 * Cambia de tipo adaptando los datos: si aún son los de ejemplo se ponen los
 * del nuevo tipo; con barras de error se añaden o quitan las columnas «±».
 */
function switchChart(data: ChartData, type: ChartData["chartType"]): ChartData {
  const from = chartGroup(data.chartType),
    to = chartGroup(type);
  let next: ChartData = {
    ...data,
    chartType: type,
    xScale: type === "scatter" ? data.xScale : "value",
  };
  if (from === to) return next;
  if (Object.values(SAMPLES).some((sample) => sameData(data.data, sample.data))) {
    const sample = SAMPLES[to];
    next = { ...next, ...sample, data: sample.data!.map((r) => [...r]) };
    return { ...next, colors: colorsFor(next.data, [], to === "error") };
  }
  if (to === "error") {
    // Cada serie con su columna «±» vacía, hasta el máximo de cinco columnas.
    const series = data.data[0]!.slice(1, 3);
    const rows = data.data.map((row, r) => [
      row[0]!,
      ...series.flatMap((_, i) => [
        row[i + 1] ?? "",
        r === 0 ? `± ${row[i + 1] || `Serie ${i + 1}`}` : "",
      ]),
    ]);
    return { ...next, data: rows, colors: colorsFor(rows, [], true) };
  }
  if (from === "error") {
    const rows = data.data.map((row) => row.filter((_, i) => i === 0 || i % 2 === 1));
    return { ...next, data: rows, colors: colorsFor(rows, data.colors.filter((_, i) => i % 2 === 0)) };
  }
  return next;
}
/** Nombre de cada columna de la tabla de datos según el tipo. */
function columnName(data: ChartData, j: number): string {
  const group = chartGroup(data.chartType);
  if (j === 0)
    return group === "pie" ? "Sector" : group === "scatter" ? "X (número)" : "Etiquetas (eje X)";
  if (group === "pie") return j === 1 ? "Valor" : `No se usa`;
  if (group === "error") return j % 2 === 1 ? `Serie ${(j + 1) / 2}` : `± error ${j / 2}`;
  return `Serie ${j}`;
}
/** Datos ficticios para que una gráfica nueva se vea desde el principio. */
function sampleChart(): ChartData {
  const base = newAcademic("chart") as ChartData;
  return {
    ...base,
    title: "Ejemplo con datos ficticios",
    xLabel: "Semana",
    yLabel: "Horas de estudio",
    data: [
      ["Semana", "Grupo A", "Grupo B"],
      ["1", "4", "3"],
      ["2", "6", "5"],
      ["3", "5", "7"],
      ["4", "8", "6"],
    ],
    colors: ["#233f66", "#74283e"],
    legend: true,
  };
}
export default function AcademicDialog({
  kind,
  initial,
  editing,
  tables,
  onSave,
  onClose,
}: {
  kind: AcademicKind;
  initial?: AcademicData;
  editing: boolean;
  tables: TableData[];
  onSave: (d: AcademicData) => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<AcademicData | null>(
      () =>
        initial ??
        (kind === "image"
          ? null
          : kind === "chart"
            ? sampleChart()
            : newAcademic(kind)),
    ),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [emptyAttempt, setEmptyAttempt] = useState(false);
  const emptyTable =
    !editing &&
    data?.kind === "table" &&
    data.cells.every((row) => row.every((cell) => !cell.trim()));
  const preview = useMemo(() => {
    if (!data) return { html: "", error: "" };
    try {
      return { html: academicHtml(data), error: "" };
    } catch (e) {
      return {
        html: "",
        error: e instanceof Error ? e.message : "Revisa los datos.",
      };
    }
  }, [data]);
  // Mientras se corrige un dato se mantiene la última vista válida, atenuada.
  const lastPreview = useRef("");
  if (preview.html) lastPreview.current = preview.html;
  function submit(e: FormEvent) {
    e.preventDefault();
    try {
      if (emptyTable) {
        setEmptyAttempt(true);
        setError("");
        return;
      }
      if (!data || preview.error)
        throw Error(preview.error || "Selecciona una imagen.");
      onSave(validateAcademic(data));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se ha podido insertar.",
      );
    }
  }
  return (
    <Modal
      title={`${editing ? "Editar" : "Insertar"} ${KIND_LABELS[kind].toLowerCase()}`}
      wide
      onClose={onClose}
    >
      <form className="academic-dialog" onSubmit={submit}>
        <div className="academic-dialog-fields">
          {kind === "image" ? (
            <>
              <label className="field">
                Archivo de imagen
                <input
                  type="file"
                  disabled={loading}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setLoading(true);
                    try {
                      const image = await readLogo(file);
                      setData((current) => ({
                        kind: "image",
                        image,
                        alt: current?.kind === "image" ? current.alt : "",
                        caption:
                          current?.kind === "image" ? current.caption : "",
                        widthPercent:
                          current?.kind === "image" ? current.widthPercent : 75,
                        align:
                          current?.kind === "image" ? current.align : "center",
                      }));
                      setError("");
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "No se ha podido cargar la imagen.",
                      );
                    } finally {
                      setLoading(false);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              <p>
                PNG, JPEG o WebP local; hasta 5 MB. Se conserva la proporción y
                se guarda una copia PNG de hasta 1.000 px y 1 MB con el
                documento.
              </p>
              {data?.kind === "image" ? (
                <div className="academic-fields">
                  <label className="field">
                    Texto alternativo
                    <input
                      maxLength={500}
                      value={data.alt}
                      onChange={(e) =>
                        setData({ ...data, alt: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Pie de imagen
                    <input
                      maxLength={500}
                      value={data.caption}
                      onChange={(e) =>
                        setData({ ...data, caption: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Ancho de imagen (%)
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={data.widthPercent}
                      onChange={(e) =>
                        setData({
                          ...data,
                          widthPercent: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    Alineación de imagen
                    <select
                      aria-label="Alineación de imagen"
                      value={data.align}
                      onChange={(e) =>
                        setData({
                          ...data,
                          align: e.target.value as ImageData["align"],
                        })
                      }
                    >
                      <option value="left">Izquierda</option>
                      <option value="center">Centro</option>
                      <option value="right">Derecha</option>
                    </select>
                  </label>
                </div>
              ) : null}
            </>
          ) : data?.kind === "formula" ? (
            <FormulaFields data={data} onChange={setData} />
          ) : data?.kind === "table" ? (
            <TableFields data={data} onChange={setData} />
          ) : data?.kind === "chart" ? (
            <ChartFields data={data} onChange={setData} tables={tables} />
          ) : null}
        </div>
        <section
          className="academic-preview"
          aria-label="Vista previa del elemento"
        >
          <h3>Vista previa</h3>
          {preview.html || lastPreview.current ? (
            <div
              className={`document-body ${preview.html ? "" : "preview-stale"}`}
              dangerouslySetInnerHTML={{
                __html: preview.html || lastPreview.current,
              }}
            />
          ) : null}
          {preview.error ? (
            <p className="notice">{preview.error}</p>
          ) : !preview.html ? (
            <p>Selecciona un archivo para ver la imagen.</p>
          ) : null}
        </section>
        {error ? (
          <p role="alert" className="notice error">
            {error}
          </p>
        ) : null}
        {emptyAttempt && emptyTable ? (
          <p role="alert" className="notice error" id="empty-table-notice">
            La tabla está vacía. Escribe datos en al menos una celda para
            insertarla.
          </p>
        ) : null}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="button primary"
            disabled={loading || !data || !!preview.error}
            aria-describedby={
              emptyAttempt && emptyTable ? "empty-table-notice" : undefined
            }
          >
            {editing ? "Guardar elemento" : "Insertar elemento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function tablesIn(content: RichNode): TableData[] {
  const result: TableData[] = [];
  function visit(n: RichNode) {
    if (n.attrs?.data?.kind === "table") result.push(n.attrs.data);
    n.content?.forEach(visit);
  }
  visit(content);
  return result;
}
