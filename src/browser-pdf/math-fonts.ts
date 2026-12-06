import { configureMathLoader } from "./math.js";
const fonts = import.meta.glob(
  "../../node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/*.js",
);
configureMathLoader((name) => {
  const file = name.split("/").at(-1);
  const load =
    fonts[
      `../../node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/${file}`
    ];
  if (!load)
    throw Error("Esta fórmula requiere un recurso matemático no disponible.");
  return load();
});
