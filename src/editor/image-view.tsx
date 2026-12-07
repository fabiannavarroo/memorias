import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { NodeViewProps } from "@tiptap/react";
import {
  AUTO_WRAP,
  figureLayout,
  type FigureData,
  type FlowFloat,
} from "../academic/data.js";
import { renderChart } from "../academic/render.js";
import NumberToggle from "./number-toggle.js";
const ALIGNS = [
  ["left", "Izquierda"],
  ["center", "Centro"],
  ["right", "Derecha"],
] as const;
const CORNERS = ["nw", "ne", "sw", "se"] as const;
const clamp = (value: number) => Math.min(100, Math.max(10, Math.round(value)));
/**
 * Imagen o gráfica editable en la hoja: asas de tamaño, posición, texto al
 * lado y barra flotante propia.
 */
export default function ImageView({
  props,
  data,
  float,
  prefix,
  canMoveUp,
  canMoveDown,
  onMove,
  onEdit,
}: {
  props: NodeViewProps;
  data: FigureData;
  /** Colocación con texto al lado (o null si va en su propia línea). */
  float: FlowFloat | null;
  prefix: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
  onEdit: () => void;
}) {
  const figure = useRef<HTMLElement>(null);
  const drag = useRef<{
    x: number;
    width: number;
    container: number;
    sign: number;
  } | null>(null);
  const [live, setLive] = useState<number | null>(null);
  const layout = figureLayout(data);
  const width = live ?? layout.width;
  const isImage = data.kind === "image";
  const noun = isImage ? "imagen" : "gráfica";
  const update = (changes: Partial<FigureData>) =>
    props.updateAttributes({ data: { ...data, ...changes } });
  const chart = useMemo(() => {
    if (data.kind !== "chart") return "";
    try {
      return renderChart(data);
    } catch {
      return "<p>No se puede dibujar la gráfica. Edita sus datos.</p>";
    }
  }, [data]);
  /** Ancho disponible de la línea (sin los márgenes de la hoja). */
  function lineWidth(): number {
    const root = figure.current?.closest(".ProseMirror") as HTMLElement | null;
    if (!root) return figure.current?.parentElement?.getBoundingClientRect().width ?? 0;
    const css = getComputedStyle(root);
    return (
      root.clientWidth -
      (parseFloat(css.paddingLeft) || 0) -
      (parseFloat(css.paddingRight) || 0)
    );
  }
  /** Con texto al lado, el ancho lo lleva el contenedor que flota. */
  const floating = () =>
    float
      ? (figure.current?.closest("[data-wrap]") as HTMLElement | null)
      : null;
  function start(corner: (typeof CORNERS)[number], e: PointerEvent) {
    const container = lineWidth();
    if (!container) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    // Centrada crece por los dos lados: el desplazamiento cuenta doble.
    const side = corner.endsWith("e") ? 1 : -1;
    drag.current = {
      x: e.clientX,
      // Se parte del ancho guardado, no del medido: la figura medida es algo
      // más estrecha (separación, bordes) y un simple clic la encogía.
      width: (layout.width / 100) * container,
      container,
      sign: side * (layout.align === "center" && !float ? 2 : 1),
    };
    setLive(layout.width);
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    // Un temblor al hacer clic no cambia el tamaño.
    if (Math.abs(e.clientX - d.x) < 3 && live === layout.width) return;
    const next = clamp(
      ((d.width + (e.clientX - d.x) * d.sign) / d.container) * 100,
    );
    const wrapper = floating();
    if (wrapper) wrapper.style.width = `${next}%`;
    setLive(next);
  }
  function end() {
    if (!drag.current) return;
    drag.current = null;
    if (live !== null && live !== layout.width) update({ widthPercent: live });
    setLive(null);
  }
  function keyResize(e: KeyboardEvent) {
    const step =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? 5
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -5
          : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = clamp(layout.width + step);
    if (next !== layout.width) update({ widthPercent: next });
  }
  const captionAlign = layout.captionAlign;
  return (
    <figure
      ref={figure}
      className={`academic-${data.kind} align-${layout.align} image-figure`}
      style={{ width: float ? "100%" : `${width}%` }}
    >
      <div
        className="image-toolbar"
        role="toolbar"
        aria-label={`Opciones de ${noun}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <span
          data-drag-handle
          className="drag-academic"
          title="Arrastra para reordenar"
        >
          ⠿
        </span>
        <span className="image-align" role="group" aria-label="Alineación">
          <span className="image-align-label">{isImage ? "Imagen" : "Gráfica"}</span>
          {ALIGNS.map(([value, name]) => (
            <button
              key={value}
              type="button"
              aria-pressed={layout.align === value}
              onClick={() => update({ align: value })}
            >
              {name}
            </button>
          ))}
        </span>
        <button
          type="button"
          aria-pressed={!!float}
          title={`El texto rodea la figura y otras figuras pueden ponerse a su lado. Las figuras de hasta el ${AUTO_WRAP} % lo hacen solas.`}
          onClick={() =>
            update(
              float
                ? { wrap: false }
                : {
                    wrap: true,
                    // A todo el ancho no queda sitio al lado.
                    ...(layout.width > AUTO_WRAP ? { widthPercent: 45 } : {}),
                  },
            )
          }
        >
          Texto al lado
        </button>
        <span className="image-align" role="group" aria-label="Alineación del pie">
          <span className="image-align-label">Pie</span>
          {ALIGNS.map(([value, name]) => (
            <button
              key={value}
              type="button"
              aria-label={`Pie: ${name.toLowerCase()}`}
              title={`Alinear el pie: ${name.toLowerCase()}`}
              aria-pressed={captionAlign === value}
              onClick={() => update({ captionAlign: value })}
            >
              {name}
            </button>
          ))}
        </span>
        {data.kind === "image" ? (
          <label>
            Texto alternativo
            <input
              maxLength={500}
              value={data.alt}
              placeholder="Describe la imagen"
              onChange={(e) => update({ alt: e.target.value })}
            />
          </label>
        ) : null}
        <NumberToggle
          kind="figure"
          unnumbered={!!data.unnumbered}
          onChange={(unnumbered) => update({ unnumbered })}
        />
        <button type="button" onClick={onEdit}>
          Editar {noun}
        </button>
        <button
          type="button"
          aria-label={`Subir ${noun}`}
          disabled={!canMoveUp}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={`Bajar ${noun}`}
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
          Eliminar {noun}
        </button>
      </div>
      <div className="image-frame">
        {data.kind === "image" ? (
          <img src={data.image.dataUrl} alt={data.alt} draggable={false} />
        ) : (
          <div
            className="chart-frame"
            role="img"
            aria-label={data.title || "Gráfica"}
            dangerouslySetInnerHTML={{ __html: chart }}
          />
        )}
        {CORNERS.map((corner) => (
          <span
            key={corner}
            className={`image-handle ${corner}`}
            {...(corner === "se"
              ? {
                  role: "slider",
                  tabIndex: 0,
                  "aria-label": `Ancho de ${noun}`,
                  "aria-valuemin": 10,
                  "aria-valuemax": 100,
                  "aria-valuenow": width,
                  "aria-valuetext": `${width} %`,
                  onKeyDown: keyResize,
                }
              : { "aria-hidden": true })}
            onPointerDown={(e) => start(corner, e)}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        ))}
        {live !== null ? <span className="image-size">{live} %</span> : null}
      </div>
      {/* El pie se escribe directamente en la hoja, como en un procesador de textos. */}
      <figcaption style={{ textAlign: captionAlign }}>
        {prefix ? <span className="figure-prefix">{prefix} </span> : null}
        {/* Área de una línea que salta de línea si no cabe, como en el PDF. */}
        <textarea
          className="sheet-input figure-caption"
          aria-label="Pie de la figura"
          placeholder="Escribe el pie de la figura"
          maxLength={500}
          rows={1}
          value={data.caption}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) =>
            update({ caption: e.target.value.replace(/\n/g, " ") })
          }
        />
      </figcaption>
    </figure>
  );
}
