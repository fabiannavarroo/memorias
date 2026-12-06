import FormulaFields from "./FormulaFields.js";
import { useState, useMemo, useRef, type FormEvent } from "react";
import type { RichNode } from "../domain/project.js";
import {
  KIND_LABELS,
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
      <div className="academic-fields">
        <label className="field">
          Tipo de gráfica
          <select
            aria-label="Tipo de gráfica"
            value={data.chartType}
            onChange={(e) =>
              onChange({
                ...data,
                chartType: e.target.value as ChartData["chartType"],
                xScale: "value",
              })
            }
          >
            <option value="line">Líneas</option>
            <option value="area">Área</option>
            <option value="bar">Barras</option>
            <option value="barStacked">Barras apiladas</option>
            <option value="barHorizontal">Barras horizontales</option>
            <option value="scatter">Dispersión</option>
            <option value="pie">Quesito (sectores)</option>
            <option value="doughnut">Anillo</option>
          </select>
        </label>
      </div>
      {isPieChart(data.chartType) ? (
        <p>
          La primera columna da el nombre de cada sector y la segunda, su valor.
          Solo se usa la primera serie y los porcentajes se calculan solos.
        </p>
      ) : (
        <p>
          La primera fila contiene nombres de series. La primera columna es X;
          las demás son valores Y. Una celda vacía es un dato ausente, nunca
          cero. Las líneas conservan huecos; la dispersión omite pares
          incompletos.
        </p>
      )}
      <DataGrid maxColumns={5} value={data.data} onChange={grid} />
      <div className="academic-fields">
        {(
          [
            ["title", "Título de gráfica"],
            ["caption", "Pie de gráfica"],
            ["xLabel", "Nombre del eje X"],
            ["yLabel", "Nombre del eje Y"],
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
        <div className="academic-fields">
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
          {data.colors.map((c, i) => (
            <label className="field" key={i}>
              Color serie {i + 1}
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
          ))}
        </div>
      </details>
    </>
  );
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
