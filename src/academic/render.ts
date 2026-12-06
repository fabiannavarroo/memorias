import katex from "katex";
import { init, use } from "echarts/core";
import { LineChart, BarChart, ScatterChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  TitleComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import {
  chartNumbers,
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
  const chart = init(null, null, {
    renderer: "svg",
    ssr: true,
    width: 640,
    height: 340,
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
        textStyle: { fontSize: 16, width: 600, overflow: "break" },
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
function axesOption(
  d: ChartData,
  labels: string[],
  series: { name: string; values: (number | null)[] }[],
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
    d.chartType === "area"
      ? "line"
      : d.chartType === "barStacked" || horizontal
        ? "bar"
        : d.chartType;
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
    series: series.map((s, i) => ({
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
      itemStyle: { color: d.colors[i] },
      lineStyle: { color: d.colors[i] },
      label: { show: false },
    })),
  };
}
export function academicHtml(input: AcademicData, prefix = ""): string {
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
  if (d.kind === "image")
    return `<figure class="academic-image align-${d.align}" style="width:${d.widthPercent}%"><img src="${d.image.dataUrl}" alt="${e(d.alt)}">${prefix || d.caption ? `<figcaption style="text-align:${d.captionAlign ?? "center"}">${e([prefix, d.caption].filter(Boolean).join(" "))}</figcaption>` : ""}</figure>`;
  if (d.kind === "chart")
    return `<figure class="academic-chart">${renderChart(d)}${prefix || d.caption ? `<figcaption>${e([prefix, d.caption].filter(Boolean).join(" "))}</figcaption>` : ""}</figure>`;
  const row = (r: string[], tag: "th" | "td") =>
    `<tr>${r.map((v, i) => `<${tag} style="text-align:${d.aligns[i]}">${e(v).replaceAll("\n", "<br>")}</${tag}>`).join("")}</tr>`;
  return `<div class="academic-table"><table>${prefix || d.title ? `<caption>${e([prefix, d.title].filter(Boolean).join(" "))}</caption>` : ""}<colgroup>${d.widths.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>${d.header ? `<thead>${row(d.cells[0]!, "th")}</thead>` : ""}<tbody>${d.cells
    .slice(d.header ? 1 : 0)
    .map((r) => row(r, "td"))
    .join(
      "",
    )}</tbody></table>${d.caption ? `<p class="table-note">${e(d.caption)}</p>` : ""}</div>`;
}
