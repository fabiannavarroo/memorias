import NumberToggle from "./number-toggle.js";
import { Fragment, useState } from "react";
import { rowGapsOf, type RowGap } from "./pagination.js";
import type { NodeViewProps } from "@tiptap/react";
import type { TableData } from "../academic/data.js";
const MAX_ROWS = 201,
  MAX_COLS = 12;
/** Reparte los anchos al añadir o quitar columnas conservando su proporción. */
function resize(widths: number[], keep: number[]): number[] {
  const kept = keep.map((i) => widths[i] ?? 0);
  const total = kept.reduce((a, b) => a + b, 0);
  const scaled = total > 0 ? kept.map((w) => (w / total) * 100) : kept;
  return scaled.every((w) => w >= 1)
    ? scaled
    : scaled.map(() => 100 / scaled.length);
}
/** Tabla editable directamente en la hoja. */
export default function TableView({
  props,
  data,
  prefix,
  canMoveUp,
  canMoveDown,
  onMove,
  onEdit,
}: {
  props: NodeViewProps;
  data: TableData;
  prefix: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
}) {
  // Sin celda enfocada, «+ Fila» y «+ Columna» añaden al final.
  const [focus, setFocus] = useState<{ row: number; col: number } | null>(null);
  const pageRows = new Map<number, RowGap>(
    rowGapsOf(props.decorations).map((g) => [g.row, g]),
  );
  const rows = data.cells.length,
    cols = data.cells[0]!.length;
  const row = Math.min(focus?.row ?? rows - 1, rows - 1),
    col = Math.min(focus?.col ?? cols - 1, cols - 1);
  const update = (changes: Partial<TableData>) =>
    props.updateAttributes({ data: { ...data, ...changes } });
  function setCell(i: number, j: number, value: string) {
    update({
      cells: data.cells.map((r, k) =>
        k === i ? r.map((x, l) => (l === j ? value : x)) : r,
      ),
    });
  }
  function addRow() {
    const at = row + 1;
    update({
      cells: [
        ...data.cells.slice(0, at),
        Array.from({ length: cols }, () => ""),
        ...data.cells.slice(at),
      ],
    });
  }
  function addColumn() {
    const at = col + 1;
    const share = 100 / (cols + 1),
      scale = (w: number) => (w * (100 - share)) / 100;
    const widths = [
      ...data.widths.slice(0, at).map(scale),
      share,
      ...data.widths.slice(at).map(scale),
    ];
    update({
      cells: data.cells.map((r) => [...r.slice(0, at), "", ...r.slice(at)]),
      widths: widths.every((w) => w >= 1)
        ? widths
        : widths.map(() => 100 / widths.length),
      aligns: [...data.aligns.slice(0, at), "left", ...data.aligns.slice(at)],
    });
  }
  function removeRow() {
    if (rows <= 1) return;
    update({ cells: data.cells.filter((_, k) => k !== row) });
  }
  function removeColumn() {
    if (cols <= 1) return;
    const keep = data.widths.map((_, i) => i).filter((i) => i !== col);
    update({
      cells: data.cells.map((r) => r.filter((_, k) => k !== col)),
      widths: resize(data.widths, keep),
      aligns: data.aligns.filter((_, k) => k !== col),
    });
  }
  return (
    <div className="academic-table sheet-table">
      <table>
        <caption>
          {prefix ? <span className="table-prefix">{prefix} </span> : null}
          <input
            className="sheet-input"
            aria-label="Título de tabla"
            placeholder="Título de la tabla (opcional)"
            maxLength={500}
            value={data.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </caption>
        <colgroup>
          {data.widths.map((w, i) => (
            <col key={i} style={{ width: `${w}%` }} />
          ))}
        </colgroup>
        <tbody>
          {data.cells.map((r, i) => {
            const Cell = data.header && i === 0 ? "th" : "td";
            const gap = pageRows.get(i);
            return (
              <Fragment key={i}>
                {gap ? <PageGapRow gap={gap} cols={cols} /> : null}
                <tr>
                  {r.map((value, j) => (
                    <Cell key={j} style={{ textAlign: data.aligns[j] }}>
                      <textarea
                        className="sheet-cell"
                        aria-label={`Fila ${i + 1}, columna ${j + 1}`}
                        maxLength={2000}
                        rows={Math.max(1, value.split("\n").length)}
                        value={value}
                        style={{ textAlign: data.aligns[j] }}
                        onFocus={() => setFocus({ row: i, col: j })}
                        onChange={(e) => setCell(i, j, e.target.value)}
                      />
                    </Cell>
                  ))}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <input
        className="sheet-input table-note"
        aria-label="Nota al pie de tabla"
        placeholder="Nota al pie (opcional)"
        maxLength={500}
        value={data.caption}
        onChange={(e) => update({ caption: e.target.value })}
      />
      <div
        className="table-sheet-actions"
        role="toolbar"
        aria-label="Acciones de tabla"
      >
        <button type="button" disabled={rows >= MAX_ROWS} onClick={addRow}>
          + Fila
        </button>
        <button type="button" disabled={cols >= MAX_COLS} onClick={addColumn}>
          + Columna
        </button>
        <button type="button" disabled={rows <= 1} onClick={removeRow}>
          Quitar fila {row + 1}
        </button>
        <button type="button" disabled={cols <= 1} onClick={removeColumn}>
          Quitar columna {col + 1}
        </button>
        <label className="check-field">
          <input
            type="checkbox"
            checked={data.header}
            onChange={(e) => update({ header: e.target.checked })}
          />
          Primera fila como encabezado
        </label>
        <NumberToggle
          kind="table"
          unnumbered={!!data.unnumbered}
          onChange={(unnumbered) => update({ unnumbered })}
        />
        <button type="button" onClick={onEdit}>
          Más opciones
        </button>
        <span
          data-drag-handle
          className="drag-academic"
          title="Arrastra para reordenar"
        >
          ⠿
        </span>
        <button
          type="button"
          aria-label="Subir tabla"
          disabled={!canMoveUp}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label="Bajar tabla"
          disabled={!canMoveDown}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button
          type="button"
          className="danger-text"
          onClick={() => props.deleteNode()}
        >
          Eliminar tabla
        </button>
      </div>
    </div>
  );
}

/**
 * Hoja nueva entre dos filas (vista por páginas). Va con una fila oculta para
 * que las filas alternas sigan con el mismo color.
 */
function PageGapRow({ gap, cols }: { gap: RowGap; cols: number }) {
  return (
    <>
      <tr className="page-gap-row" aria-hidden="true">
        <td colSpan={cols}>
          <span
            className="page-gap"
            contentEditable={false}
            style={{ marginLeft: -gap.left, marginRight: -gap.right }}
          >
            <span className="page-gap-end" style={{ height: gap.end }} />
            <span className="page-gap-band" style={{ height: gap.band }} />
            <span className="page-gap-start" style={{ height: gap.start }} />
          </span>
        </td>
      </tr>
      <tr className="page-gap-row page-gap-parity" aria-hidden="true" />
    </>
  );
}
