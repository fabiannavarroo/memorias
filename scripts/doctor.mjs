import { access, readFile } from "node:fs/promises";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
let failed = false;
function report(name, ok, message = "") {
  console.log(
    `${ok ? "OK" : "ERROR"} · ${name}${message ? ": " + message : ""}`,
  );
  if (!ok) failed = true;
}
report(
  "Node.js",
  Number(process.versions.node.split(".")[0]) >= 24,
  process.versions.node + " (se requiere 24 o superior)",
);
for (const file of [
  "dist/index.html",
  "runtime/server/index.js",
  "src/pdf/academic.css",
  "src/templates/document.css",
  "node_modules/@fontsource/libertinus-serif/files/libertinus-serif-latin-400-normal.woff2",
  "node_modules/@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff2",
  "node_modules/katex/dist/katex.min.css",
]) {
  try {
    await access(resolve(root, file));
    report(file, true);
  } catch {
    report(
      file,
      false,
      "Falta este archivo. Instala las dependencias o vuelve a extraer el paquete completo. En el código fuente, ejecuta npm run build.",
    );
  }
}
try {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ timeout: 20000 });
  try {
    const page = await browser.newPage();
    await page.setContent(
      '<!doctype html><meta charset="utf-8"><p>Comprobación local de PDF</p>',
    );
    const pdf = await page.pdf();
    report("Chromium y PDF", pdf.subarray(0, 5).toString() === "%PDF-");
  } finally {
    await browser.close();
  }
} catch {
  report(
    "Chromium y PDF",
    false,
    "Ejecuta npm run setup:browser. En Linux puede ser necesario npx playwright install --with-deps chromium.",
  );
}
const pkg = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
console.log(
  `Memorias ${pkg.version} · ${failed ? "Instalación incompleta" : "Preparado para npm start y http://127.0.0.1:4173"}`,
);
process.exitCode = failed ? 1 : 0;
