import { createProject, type RichNode } from "../src/domain/project.js";
import {
  equalWidths,
  type AcademicData,
  type ChartData,
} from "../src/academic/data.js";
export const tinyPng = {
  name: "figura-ficticia.png",
  dataUrl:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAeAAAADwCAIAAABXFyDtAAAJJUlEQVR4nO3af3DXdR3A8fe274BBCzF/I/LL6UBRxJigQhxCnuiIEBUpKK8ybUihZyWWl4V2aVcRFHTnFYlyemIixHWikqAgoPLDH8Ch8sOJIIpK/kDZd1s3v8rZGmPoIS/08fjrs+/e38/7NcY997n3lrdt+84EQDz5+3sAABom0ABBCTRAUAINEJRAAwQl0ABBCTRAUAINEJRAAwQl0ABBCTRAUJmmLCobPHrfTwLwObJ01qQ9rvEEDRCUQAMEJdAAB/IZ9N6emwDwyX+f5wkaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaICiBBghKoAGCEmiAoAQaIKjM/h7gc6TPsLEnHNchd923rNuIIf37D7963h03p5TuuW/hvXMXFRTkF7cqGlcx4rBDDkop7frsR69zN6mtrX1nx7tjv3t+jxNLUkr3zl1005Q7Z/91/MEHFTdlu5n3Lbz7Xw+3LGrRsqj5T38w/PBD2jz06Mo7Zj+UUlqx6vnuXTunlC44t+8NE6fvbn298RocoMEvPy8vVVVVDzn79PPO6tXgkGcOG9un54m//sl3ci9e97u/z1u04pEZv08pzX5g8V1z5mcymWw2e1F5v3P7n7ZvvlEQhUB/egozmSk3/vD/X1+yYs1Dj6685aYrMwUFt959/68m3j7x+oo93uS5jS9d99up0yeOSyk9vPSpi8r7LXz8mfIBvZqy3X0LnrjlpquaNytc9MSq6/8w7c/jx/TrfXK/3ifnsrvrXTdMnL679fXu2eAAu5t8x7s7rxo/pahF87POOOX/h2yWyWzctLWmpiY/P7+2tvbFza82y9T9L128bPWs+xf9afyY4lZFb76948pfTj70SweVnXx8o//kcGBzxLH/3XbPg9//xrmZgoKU0rBBfVo0K6ypqdnjuzofc+TW195IKb373s4d7+382ldPf+Sxp5u4XcWo8ubNClNKp5/a9egjD81WV3+S9Xs7QFGLZmO+PeSOWf/e3YLSzu1WPbsxpbR2/aaSDkflXpx2zwNjLvl6cauilFJxq6IrLhly64y5TdkODlwCvf+te2HzsR3a5q5bFrW4+dpL8/P3/H1ZsnxNz5Pqnh8XL1vdu0fX9m0P37x1W1W2uinbHdep3a4Px1VcnPvZ8LHX7+0AKaVjO7at3PzK7j7bq0eXR5etfv/Oq3r16JJ7cUPlluM7Hb1rTWmndusrtzRlLzhwOeL49FRls5eNm5C7vqZiePu2h+euqz98IJ0+c96CpU9te/0/d03+eeM3yWarN2zacuekn6WU5i95cu36F+ctXP7Ka9uXPf3sad1LG9+uKY/nH7XH9Q0OMPm22StXrRte3i93clJPdXVNJlNQb8iKUYO7lXasC3T3LjPmLPjexYMef3LtsEF9G9y0NqWUl7dXXwgccAT607O7Q+FjjjrsuQ2bupa0HzGkf/nA3ud8q+5Yua4/+Xm5o9jq6pqCgvx6N5n2jwf++eDikUMHvPDS1tsnXJN7kn3ksad3BbqR7dauf/HE9381V1tbe/2E237xo5GNjN34+pqamgYHuPyb5Y3c85m1G45tf9Tuhvxiccu8vLyXX309pdSqZYvcix3bHbFmXeVJpZ1yH655vrLTMUc2sgV8Bjji2P+GnH3GX26fkzvYnTFnQUH+Bw+GXUvaL1mxpi58y1d1LWlf711l3UufeXbjytXrSjp+cDzS/YTOS5bXnQw0btigvlOmzd5ZlU0pzX34iaqqqk+y/mMM8OZb70yaeu/IoQMbWdP71K6Tp80u+/CHTUpp5NABE/828613dtTd4e0dk6bOHDV0wB73ggOaJ+j975x+PTdUbhlxxY2HHNz6nH5lBfkfnPBefekFN0yaPvWuul+FXTt6RL13tW972HPrN81f/GTuJDql1KJ5szatizdUbunQ7ohGthvYp0flS1tHjf1Nm9ZfaNO6+MeXXdj4eI2vn7+kqQPkTjPy8lI2Wz3q/IGndiupd8TRrbRjxajBueszv3zC5Gmzp/+x7sE857RTury87Y3Lx00oLCzMZrMXnveVnv6Eg8+6vG3bd+5xUdng0buul86atI9HAvhs2tuWOuIACEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCEqgAYISaICgBBogKIEGCCqzt28oGzx630wCwP/wBA0QlEADBCXQAEHlbdu+c3/PAEADPEEDBCXQAEEJNEBQAg0QlEADBCXQAEEJNEBQAg0QlEADBCXQAEEJNECK6b/leXqBA+u3WAAAAABJRU5ErkJggg==",
};
export const demoChart = (
  chartType: ChartData["chartType"] = "line",
): ChartData => ({
  kind: "chart",
  chartType,
  title: `Ensayo ficticio · ${chartType}`,
  caption: "Gráfica con datos demostrativos",
  xLabel: "Tiempo",
  yLabel: "Respuesta",
  xUnit: "s",
  yUnit: "u",
  data: [
    ["X", "Serie A", "Serie B"],
    ["1", "2", "4"],
    ["2", "", "5"],
    ["3", "6", "7"],
    ["4", "8", ""],
  ],
  decimal: ".",
  colors: ["#233f66", "#74283e"],
  legend: true,
  xScale: "value",
  yScale: "value",
});
export function academicFixture(long = false) {
  const p = createProject(
    "Herramientas académicas · datos ficticios",
    "Alex Ejemplo · persona ficticia",
    "Institución de demostración",
  );
  const block = (id: string, data: AcademicData): RichNode => ({
    type: "academicBlock",
    attrs: { id, data },
  });
  p.content = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { id: "inicio", level: 1 },
        content: [{ type: "text", text: "Ensayo académico ficticio" }],
      },
      {
        type: "paragraph",
        attrs: { id: "inline-p" },
        content: [
          {
            type: "text",
            text: "Fórmula en línea: ",
            marks: [
              {
                type: "textStyle",
                attrs: {
                  color: "#c62828",
                  backgroundColor: "#fff176",
                  fontSize: "14pt",
                },
              },
            ],
          },
          {
            type: "inlineFormula",
            attrs: {
              id: "inline-math",
              data: {
                kind: "formula",
                latex: "x^{2}+y^{2}=z^{2}",
                display: false,
              },
            },
          },
        ],
      },
      block("formula", {
        kind: "formula",
        latex: "\\int_0^1 x^2\\,dx=\\frac{1}{3}",
        display: true,
      }),
      block("tabla", {
        kind: "table",
        title: "Tabla de mediciones ficticias",
        caption: "Celdas vacías conservadas, sin ejecutar fórmulas.",
        header: true,
        widths: equalWidths(3),
        aligns: ["left", "center", "right"],
        cells: [
          ["Código", "Valor", "Observación"],
          ...Array.from({ length: long ? 85 : 5 }, (_, i) => [
            `REG-${String(i + 1).padStart(3, "0")}`,
            i === 2 ? "" : `${i + 1},25`,
            i === 1 ? "=SUMA(A1:A2)" : `Dato ficticio ${i + 1}`,
          ]),
        ],
      }),
      block("imagen", {
        kind: "image",
        image: { ...tinyPng },
        alt: "Cuadrado de color de prueba",
        caption: "Imagen ficticia de ensayo",
        widthPercent: 30,
        align: "center",
      }),
      ...(["line", "bar", "scatter"] as const).map((type) =>
        block(`grafica-${type}`, demoChart(type)),
      ),
      {
        type: "paragraph",
        attrs: { id: "fin" },
        content: [
          { type: "text", text: "FIN-FASE-4 · todos los datos son ficticios." },
        ],
      },
    ],
  };
  return p;
}
