import katex from "katex";
import { init, use } from "echarts/core";
import {
  LineChart,
  BarChart,
  ScatterChart,
  PieChart,
  CustomChart,
} from "echarts/charts";
import {
  GridComponent,
  TitleComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import {
  chartCanvas,
  chartNumbers,
  figureLayout,
  isErrorChart,
  isPieChart,
  validateAcademic,
  type AcademicData,
  type ChartData,
} from "./data.js";
use([
  LineChart,
  BarChart,
  ScatterChart,
  PieChart,
  CustomChart,
  GridComponent,
  TitleComponent,
  LegendComponent,
  SVGRenderer,
]);
export const escapeAcademic = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function renderChart(d: ChartData): string {
  const { labels, series, x } = chartNumbers(d);
  // Una gráfica reducida se dibuja en un lienzo más pequeño en lugar de
  // encogerla: así sus textos conservan un tamaño legible.
  const size = chartCanvas(d),
    canvas = size.width;
  const chart = init(null, null, {
    renderer: "svg",
    ssr: true,
    width: size.width,
    height: size.height,
  });
  const axis = (label: string, unit: string) =>
    [label, unit ? `(${unit})` : ""].filter(Boolean).join(" ");
  try {
    chart.setOption({
      animation: false,
      textStyle: { fontFamily: "Source Sans 3", fontSize: 12 },
      backgroundColor: "#fff",
      title: {
        text: d.title,
        left: "center",
        textStyle: { fontSize: 16, width: canvas - 40, overflow: "break" },
      },
      legend: {
        show: d.legend,
        bottom: 0,
        type: "plain",
        textStyle: { width: 110, overflow: "truncate" },
      },
      ...(isPieChart(d.chartType)
        ? pieOption(d, labels, series[0]!.values)
        : axesOption(d, labels, series, x, axis)),
    });
    return chart.renderToSVGString();
  } finally {
    chart.dispose();
  }
}
/** Colores de los sectores: el de la primera serie y una paleta sobria. */
const SLICES = [
  "#233f66",
  "#74283e",
  "#2f6b4f",
  "#b8860b",
  "#5b4b8a",
  "#2a7f8e",
  "#a0522d",
  "#6b7280",
  "#8a6d3b",
  "#3d5a80",
];
function pieOption(
  d: ChartData,
  labels: string[],
  values: (number | null)[],
): Record<string, unknown> {
  const palette = [d.colors[0]!, ...SLICES.filter((c) => c !== d.colors[0])];
  return {
    series: [
      {
        type: "pie",
        radius: d.chartType === "doughnut" ? ["42%", "68%"] : "68%",
        center: ["50%", d.legend ? "50%" : "55%"],
        top: 30,
        bottom: d.legend ? 40 : 10,
        data: labels.flatMap((name, i) =>
          values[i] === null
            ? []
            : [
                {
                  name: name || `Dato ${i + 1}`,
                  value: values[i],
                  itemStyle: { color: palette[i % palette.length] },
                },
              ],
        ),
        label: {
          show: true,
          fontSize: 11,
          // Sin contorno: en el PDF de la web el trazo blanco tapaba las cifras.
          color: "#333",
          textBorderWidth: 0,
          textBorderColor: "transparent",
          // Porcentaje con el separador decimal elegido en la gráfica.
          formatter: (p: { name: string; percent: number }) =>
            `${p.name}: ${p.percent.toFixed(1).replace(".", d.decimal)} %`,
        },
        labelLine: { length: 8, length2: 8 },
        itemStyle: { borderColor: "#fff", borderWidth: 1 },
      },
    ],
  };
}
/** Bigotes de error: línea vertical de valor−error a valor+error con topes. */
function errorSeries(
  values: (number | null)[],
  errors: (number | null)[],
  color: string,
  index: number,
  count: number,
  bars: boolean,
) {
  return {
    type: "custom",
    silent: true,
    z: 3,
    // El eje Y abarca también los extremos del error.
    encode: { x: 0, y: [1, 2] },
    data: values.flatMap((v, i) =>
      v === null || errors[i] === null ? [] : [[i, v - errors[i]!, v + errors[i]!]],
    ),
    renderItem: (
      _params: unknown,
      api: {
        value: (dim: number) => number;
        coord: (point: [number, number]) => [number, number];
        size: (value: [number, number]) => [number, number];
      },
    ) => {
      const x = api.value(0);
      const low = api.coord([x, api.value(1)]);
      const high = api.coord([x, api.value(2)]);
      // Con barras agrupadas, el bigote va en el centro de su barra.
      const band = api.size([1, 0])[0];
      const offset = bars && count > 1 ? (band * 0.8 * (index + 0.5)) / count - band * 0.4 : 0;
      const cx = low[0] + offset,
        cap = Math.min(8, band * 0.12);
      const line = (x1: number, y1: number, x2: number, y2: number) => ({
        type: "line",
        shape: { x1, y1, x2, y2 },
        style: { stroke: bars ? "#1f2937" : color, lineWidth: 1.2 },
      });
      return {
        type: "group",
        children: [
          line(cx, low[1], cx, high[1]),
          line(cx - cap, low[1], cx + cap, low[1]),
          line(cx - cap, high[1], cx + cap, high[1]),
        ],
      };
    },
  };
}
function axesOption(
  d: ChartData,
  labels: string[],
  series: {
    name: string;
    values: (number | null)[];
    errors?: (number | null)[];
  }[],
  x: (number | null)[],
  axis: (label: string, unit: string) => string,
): Record<string, unknown> {
  const horizontal = d.chartType === "barHorizontal",
    scatter = d.chartType === "scatter";
  const category = {
    type: scatter ? d.xScale : "category",
    ...(scatter ? {} : { data: labels }),
    name: axis(d.xLabel, d.xUnit),
    nameLocation: "middle",
    nameGap: horizontal ? 62 : 32,
    axisLabel: { hideOverlap: true, width: 90, overflow: "truncate" },
  };
  const value = {
    type: d.yScale,
    name: axis(d.yLabel, d.yUnit),
    nameLocation: "middle",
    nameGap: horizontal ? 32 : 62,
    nameTextStyle: { width: 170, overflow: "truncate" },
    axisLabel: { hideOverlap: true },
  };
  const type =
    d.chartType === "area" || d.chartType === "lineError"
      ? "line"
      : d.chartType === "barStacked" ||
          horizontal ||
          d.chartType === "barError"
        ? "bar"
        : d.chartType;
  const whiskers = isErrorChart(d.chartType)
    ? series.map((s, i) =>
        errorSeries(
          s.values,
          s.errors ?? [],
          d.colors[i * 2] ?? "#233f66",
          i,
          series.length,
          d.chartType === "barError",
        ),
      )
    : [];
  // En las de error, el color de cada serie es el de su columna de valores.
  const color = (i: number) =>
    isErrorChart(d.chartType) ? d.colors[i * 2] : d.colors[i];
  return {
    grid: {
      left: horizontal ? 100 : 85,
      right: 28,
      top: 60,
      bottom: d.legend ? 78 : 60,
      outerBoundsMode: "same",
      outerBoundsContain: "all",
    },
    xAxis: horizontal ? value : category,
    yAxis: horizontal ? { ...category, inverse: true } : value,
    series: [
      ...series.map((s, i) => ({
      name: s.name,
      type,
      data: scatter
        ? s.values.flatMap((v, j) =>
            v === null || x[j] === null ? [] : [[x[j], v]],
          )
        : s.values,
      ...(d.chartType === "area" ? { areaStyle: { opacity: 0.22 } } : {}),
      ...(d.chartType === "barStacked" ? { stack: "total" } : {}),
      connectNulls: false,
      showSymbol: true,
      symbolSize: 6,
      itemStyle: { color: color(i) },
      lineStyle: { color: color(i) },
      label: { show: false },
    })),
      ...whiskers,
    ],
  };
}
/**
 * HTML de un elemento académico. `floating`: la figura va con texto al lado y
 * su ancho lo lleva el contenedor que flota.
 */
export function academicHtml(
  input: AcademicData,
  prefix = "",
  floating = false,
): string {
  const d = validateAcademic(input),
    e = escapeAcademic;
  if (d.kind === "formula")
    return katex.renderToString(d.latex, {
      displayMode: d.display,
      throwOnError: true,
      trust: false,
      strict: "error",
      maxExpand: 500,
      maxSize: 20,
    });
  if (d.kind === "image" || d.kind === "chart") {
    // Con texto al lado, el ancho lo lleva el contenedor que flota.
    const layout = figureLayout(d),
      width = floating ? 100 : layout.width;
    const body =
      d.kind === "image"
        ? `<img src="${d.image.dataUrl}" alt="${e(d.alt)}">`
        : renderChart(d);
    return `<figure class="academic-${d.kind} align-${layout.align}" style="width:${width}%">${body}${prefix || d.caption ? `<figcaption style="text-align:${layout.captionAlign}">${e([prefix, d.caption].filter(Boolean).join(" "))}</figcaption>` : ""}</figure>`;
  }
  const row = (r: string[], tag: "th" | "td") =>
    `<tr>${r.map((v, i) => `<${tag} style="text-align:${d.aligns[i]}">${e(v).replaceAll("\n", "<br>")}</${tag}>`).join("")}</tr>`;
  return `<div class="academic-table"><table>${prefix || d.title ? `<caption>${e([prefix, d.title].filter(Boolean).join(" "))}</caption>` : ""}<colgroup>${d.widths.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>${d.header ? `<thead>${row(d.cells[0]!, "th")}</thead>` : ""}<tbody>${d.cells
    .slice(d.header ? 1 : 0)
    .map((r) => row(r, "td"))
    .join(
      "",
    )}</tbody></table>${d.caption ? `<p class="table-note">${e(d.caption)}</p>` : ""}</div>`;
}
