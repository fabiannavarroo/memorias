import { createProject, type Project, type RichNode } from "../src/domain/project.js";
import { demoChart, tinyPng } from "./academic-fixture.js";
const text =
  "Párrafo ficticio de relleno para comprobar cómo rodea el texto a las figuras colocadas a un lado. " +
  "Las mediciones que se describen son inventadas y no representan ningún experimento real; sirven solo para ver el ajuste. ";
const p = (id: string, n = 2): RichNode => ({
  type: "paragraph",
  attrs: { id },
  content: [{ type: "text", text: text.repeat(n) }],
});
/** Documento con figuras con texto al lado, una junto a otra y una gráfica reducida. */
export function figureFixture(): Project {
  const project = createProject("Figuras con texto al lado · ensayo ficticio");
  project.content = {
    type: "doc",
    content: [
      { type: "heading", attrs: { id: "intro", level: 1 }, content: [{ type: "text", text: "Figuras colocadas" }] },
      {
        type: "academicBlock",
        attrs: {
          id: "foto-izquierda",
          data: { kind: "image", image: tinyPng, alt: "Figura ficticia", caption: "Texto a la derecha", widthPercent: 40, align: "left", wrap: true },
        },
      },
      p("p1", 3),
      p("p2", 2),
      { type: "heading", attrs: { id: "pareja", level: 2 }, content: [{ type: "text", text: "Dos figuras juntas" }] },
      {
        type: "academicBlock",
        attrs: {
          id: "foto-a",
          data: { kind: "image", image: tinyPng, alt: "Primera", caption: "Primera figura", widthPercent: 48, align: "left", wrap: true },
        },
      },
      {
        type: "academicBlock",
        attrs: {
          id: "grafica-b",
          data: { ...demoChart("bar"), widthPercent: 48, align: "left", wrap: true },
        },
      },
      p("p3", 1),
      { type: "heading", attrs: { id: "reducida", level: 2 }, content: [{ type: "text", text: "Gráfica reducida" }] },
      {
        type: "academicBlock",
        attrs: {
          id: "grafica-derecha",
          data: { ...demoChart("line"), widthPercent: 45, align: "right", wrap: true },
        },
      },
      p("p4", 3),
      {
        type: "academicBlock",
        attrs: { id: "grafica-centro", data: { ...demoChart("pie"), widthPercent: 60, align: "center" } },
      },
      p("p5", 1),
    ],
  };
  project.scholarly = { ...project.scholarly, numberObjects: true };
  return project;
}
