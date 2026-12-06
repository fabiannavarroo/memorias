export const FORMULA_PARTS = [
  {
    name: "Fracción",
    labels: ["Numerador", "Denominador"],
    build: (a: string[]) => `\\frac{${a[0]}}{${a[1]}}`,
  },
  {
    name: "Potencia",
    labels: ["Base", "Exponente"],
    build: (a: string[]) => `{${a[0]}}^{${a[1]}}`,
  },
  {
    name: "Subíndice",
    labels: ["Base", "Índice"],
    build: (a: string[]) => `{${a[0]}}_{${a[1]}}`,
  },
  {
    name: "Raíz",
    labels: ["Radicando"],
    build: (a: string[]) => `\\sqrt{${a[0]}}`,
  },
  {
    name: "Sumatorio",
    labels: ["Desde (ej.: i=1)", "Hasta", "Expresión"],
    build: (a: string[]) => `\\sum_{${a[0]}}^{${a[1]}} ${a[2]}`,
  },
  {
    name: "Integral",
    labels: ["Límite inferior", "Límite superior", "Integrando", "Variable"],
    build: (a: string[]) => `\\int_{${a[0]}}^{${a[1]}} ${a[2]}\\,d${a[3]}`,
  },
  {
    name: "Límite",
    labels: ["Variable", "Destino", "Expresión"],
    build: (a: string[]) => `\\lim_{${a[0]}\\to ${a[1]}} ${a[2]}`,
  },
  {
    name: "Derivada",
    labels: ["Función", "Variable"],
    build: (a: string[]) => `\\frac{d ${a[0]}}{d ${a[1]}}`,
  },
  {
    name: "Vector",
    labels: ["Símbolo"],
    build: (a: string[]) => `\\vec{${a[0]}}`,
  },
  {
    name: "Paréntesis",
    labels: ["Expresión"],
    build: (a: string[]) => `\\left(${a[0]}\\right)`,
  },
  {
    name: "Matriz 2 × 2",
    labels: ["Celda 1,1", "Celda 1,2", "Celda 2,1", "Celda 2,2"],
    build: (a: string[]) =>
      `\\begin{pmatrix}${a[0]}&${a[1]}\\\\${a[2]}&${a[3]}\\end{pmatrix}`,
  },
];
