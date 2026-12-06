import { create, type Font } from "fontkit";
import serifRegular from "@fontsource/libertinus-serif/files/libertinus-serif-latin-400-normal.woff?url";
import serifItalic from "@fontsource/libertinus-serif/files/libertinus-serif-latin-400-italic.woff?url";
import serifBold from "@fontsource/libertinus-serif/files/libertinus-serif-latin-700-normal.woff?url";
import serifBoldItalic from "@fontsource/libertinus-serif/files/libertinus-serif-latin-700-italic.woff?url";
import sansRegular from "@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff?url";
import sansItalic from "@fontsource/source-sans-3/files/source-sans-3-latin-400-italic.woff?url";
import sansBold from "@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff?url";
import sansBoldItalic from "@fontsource/source-sans-3/files/source-sans-3-latin-700-italic.woff?url";
import mainRegular from "katex/dist/fonts/KaTeX_Main-Regular.woff?url";
import mainItalic from "katex/dist/fonts/KaTeX_Main-Italic.woff?url";
import mainBold from "katex/dist/fonts/KaTeX_Main-Bold.woff?url";
import mainBoldItalic from "katex/dist/fonts/KaTeX_Main-BoldItalic.woff?url";
import amsRegular from "katex/dist/fonts/KaTeX_AMS-Regular.woff?url";
export const fontNames = {
  "Libertinus Serif": "Libertinus",
  "Source Sans 3": "SourceSans",
} as const;
const files = {
  serifRegular,
  serifItalic,
  serifBold,
  serifBoldItalic,
  sansRegular,
  sansItalic,
  sansBold,
  sansBoldItalic,
  mainRegular,
  mainItalic,
  mainBold,
  mainBoldItalic,
  amsRegular,
};
/** Fuentes de respaldo para símbolos que las de texto no tienen (≤, ∞, ∪, ℝ…). */
export const SYMBOL_FONT = "KaTeXMain",
  DOUBLE_STRUCK_FONT = "KaTeXAMS";
const definitions = {
  Libertinus: {
    normal: "serifRegular",
    italics: "serifItalic",
    bold: "serifBold",
    bolditalics: "serifBoldItalic",
  },
  SourceSans: {
    normal: "sansRegular",
    italics: "sansItalic",
    bold: "sansBold",
    bolditalics: "sansBoldItalic",
  },
  KaTeXMain: {
    normal: "mainRegular",
    italics: "mainItalic",
    bold: "mainBold",
    bolditalics: "mainBoldItalic",
  },
  KaTeXAMS: {
    normal: "amsRegular",
    italics: "amsRegular",
    bold: "amsRegular",
    bolditalics: "amsRegular",
  },
};
function base64(bytes: Uint8Array) {
  let value = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    value += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(value);
}
export async function loadFonts() {
  const vfs: Record<string, string> = {},
    metrics = new Map<string, Font>();
  await Promise.all(
    Object.entries(files).map(async ([name, url]) => {
      const response = await fetch(url);
      if (!response.ok)
        throw Error(
          "No se han podido cargar las fuentes del PDF. Comprueba la conexión y vuelve a intentarlo.",
        );
      const bytes = new Uint8Array(await response.arrayBuffer());
      vfs[name] = base64(bytes);
      metrics.set(name, create(bytes));
    }),
  );
  return { vfs, definitions, metrics };
}
export function metricKey(font: string, bold = false, italic = false) {
  if (font === DOUBLE_STRUCK_FONT) return "amsRegular";
  const key =
    font === "Libertinus" ? "serif" : font === SYMBOL_FONT ? "main" : "sans";
  return (
    key +
    (bold ? (italic ? "BoldItalic" : "Bold") : italic ? "Italic" : "Regular")
  );
}
