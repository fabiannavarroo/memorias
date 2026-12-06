import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { NodeViewProps } from "@tiptap/react";
import type { ImageData } from "../academic/data.js";
const ALIGNS = [
  ["left", "Izquierda"],
  ["center", "Centro"],
  ["right", "Derecha"],
] as const;
const CORNERS = ["nw", "ne", "sw", "se"] as const;
const clamp = (value: number) => Math.min(100, Math.max(10, Math.round(value)));
/** Imagen editable en la hoja: asas de tamaño y barra flotante propia. */
export default function ImageView({
  props,
  data,
  prefix,
  canMoveUp,
  canMoveDown,
  onMove,
  onEdit,
}: {
  props: NodeViewProps;
  data: ImageData;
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
  const width = live ?? data.widthPercent;
  const update = (changes: Partial<ImageData>) =>
    props.updateAttributes({ data: { ...data, ...changes } });
  function start(corner: (typeof CORNERS)[number], e: PointerEvent) {
    const box = figure.current?.getBoundingClientRect(),
      container = figure.current?.parentElement?.getBoundingClientRect().width;
    if (!box || !container) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    // Centrada crece por los dos lados: el desplazamiento cuenta doble.
    const side = corner.endsWith("e") ? 1 : -1;
    drag.current = {
      x: e.clientX,
      width: box.width,
      container,
      sign: side * (data.align === "center" ? 2 : 1),
    };
    setLive(data.widthPercent);
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    setLive(
      clamp(((d.width + (e.clientX - d.x) * d.sign) / d.container) * 100),
    );
  }
  function end() {
    if (!drag.current) return;
    drag.current = null;
    if (live !== null && live !== data.widthPercent)
      update({ widthPercent: live });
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
    const next = clamp(data.widthPercent + step);
    if (next !== data.widthPercent) update({ widthPercent: next });
  }
  const label = [prefix, data.caption].filter(Boolean).join(" ");
  return (
    <figure
      ref={figure}
      className={`academic-image align-${data.align} image-figure`}
      style={{ width: `${width}%` }}
    >
      <div
        className="image-toolbar"
        role="toolbar"
        aria-label="Opciones de imagen"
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
          {ALIGNS.map(([value, name]) => (
            <button
              key={value}
              type="button"
              aria-pressed={data.align === value}
              onClick={() => update({ align: value })}
            >
              {name}
            </button>
          ))}
        </span>
        <label>
          Pie
          <input
            maxLength={500}
            value={data.caption}
            placeholder="Sin pie"
            onChange={(e) => update({ caption: e.target.value })}
          />
        </label>
        <label>
          Texto alternativo
          <input
            maxLength={500}
            value={data.alt}
            placeholder="Describe la imagen"
            onChange={(e) => update({ alt: e.target.value })}
          />
        </label>
        <button type="button" onClick={onEdit}>
          Editar imagen
        </button>
        <button
          type="button"
          aria-label="Subir imagen"
          disabled={!canMoveUp}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label="Bajar imagen"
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
          Eliminar imagen
        </button>
      </div>
      <div className="image-frame">
        <img src={data.image.dataUrl} alt={data.alt} draggable={false} />
        {CORNERS.map((corner) => (
          <span
            key={corner}
            className={`image-handle ${corner}`}
            {...(corner === "se"
              ? {
                  role: "slider",
                  tabIndex: 0,
                  "aria-label": "Ancho de imagen",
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
      {label ? <figcaption>{label}</figcaption> : null}
    </figure>
  );
}
