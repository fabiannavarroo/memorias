import katex from "katex";
import { init, use } from "echarts/core";
import { LineChart, BarChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  TitleComponent,
  LegendComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import {
  chartNumbers,
  validateAcademic,
  type AcademicData,
  type ChartData,
} from "./data.js";
use([
  LineChart,
  BarChart,
  ScatterChart,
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
      grid: {
        left: 85,
        right: 28,
        top: 60,
        bottom: d.legend ? 78 : 60,
        outerBoundsMode: "same",
        outerBoundsContain: "all",
      },
      xAxis: {
        type: d.chartType === "scatter" ? d.xScale : "category",
        ...(d.chartType === "scatter" ? {} : { data: labels }),
        name: axis(d.xLabel, d.xUnit),
        nameLocation: "middle",
        nameGap: 32,
        axisLabel: { hideOverlap: true, width: 90, overflow: "truncate" },
      },
      yAxis: {
        type: d.yScale,
        name: axis(d.yLabel, d.yUnit),
        nameLocation: "middle",
        nameGap: 62,
        nameTextStyle: { width: 170, overflow: "truncate" },
        axisLabel: { hideOverlap: true },
      },
      series: series.map((s, i) => ({
        name: s.name,
        type: d.chartType,
        data:
          d.chartType === "scatter"
            ? s.values.flatMap((v, j) =>
                v === null || x[j] === null ? [] : [[x[j], v]],
              )
            : s.values,
        connectNulls: false,
        showSymbol: true,
        symbolSize: 6,
        itemStyle: { color: d.colors[i] },
        lineStyle: { color: d.colors[i] },
        label: { show: false },
      })),
    });
    return chart.renderToSVGString();
  } finally {
    chart.dispose();
  }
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
    return `<figure class="academic-chart"><p class="chart-axes">${e([d.xLabel, d.xUnit ? `(${d.xUnit})` : ""].filter(Boolean).join(" "))} · ${e([d.yLabel, d.yUnit ? `(${d.yUnit})` : ""].filter(Boolean).join(" "))}</p>${renderChart(d)}${prefix || d.caption ? `<figcaption>${e([prefix, d.caption].filter(Boolean).join(" "))}</figcaption>` : ""}</figure>`;
  const row = (r: string[], tag: "th" | "td") =>
    `<tr>${r.map((v, i) => `<${tag} style="text-align:${d.aligns[i]}">${e(v).replaceAll("\n", "<br>")}</${tag}>`).join("")}</tr>`;
  return `<div class="academic-table"><table>${prefix || d.title ? `<caption>${e([prefix, d.title].filter(Boolean).join(" "))}</caption>` : ""}<colgroup>${d.widths.map((w) => `<col style="width:${w}%">`).join("")}</colgroup>${d.header ? `<thead>${row(d.cells[0]!, "th")}</thead>` : ""}<tbody>${d.cells
    .slice(d.header ? 1 : 0)
    .map((r) => row(r, "td"))
    .join(
      "",
    )}</tbody></table>${d.caption ? `<p class="table-note">${e(d.caption)}</p>` : ""}</div>`;
}
