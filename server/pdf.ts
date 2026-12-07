import { appRoot } from "./paths.js";
import { inspectPdfPages } from "./pdf-pages.js";
import { referenceContext } from "../src/scholarly/model.js";
import { tocEntries } from "../src/scholarly/render.js";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { ValidationError } from "../src/domain/project.js";
import { resolveStyle } from "../src/templates/style.js";
import type { Project } from "../src/domain/project.js";
import { asAcademicDocument } from "../src/pdf/project-document.js";
import { renderDocument } from "../src/pdf/render.js";
const root = appRoot;
let assetsPromise:
  Promise<{ css: string; fonts: string; katexCss: string }> | undefined;
function assets() {
  return (assetsPromise ??= (async () => {
    const [css, ...fonts] = await Promise.all([
      Promise.all([
        readFile(resolve(root, "src/pdf/academic.css"), "utf8"),
        readFile(resolve(root, "src/templates/document.css"), "utf8"),
      ]).then((parts) => parts.join("\n")),
      ...(
        [
          ["source-sans-3", "Source Sans 3", 400, "normal"],
          ["source-sans-3", "Source Sans 3", 400, "italic"],
          ["source-sans-3", "Source Sans 3", 700, "normal"],
        ] as const
      ).map(async ([pkg, family, weight, style]) => {
        const data = await readFile(
          resolve(
            root,
            `node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-${style}.woff2`,
          ),
        );
        return `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${data.toString("base64")}) format('woff2');}`;
      }),
      ...(
        [
          [400, "normal"],
          [400, "italic"],
          [700, "normal"],
        ] as const
      ).map(async ([weight, style]) => {
        const data = await readFile(
          resolve(
            root,
            `node_modules/@fontsource/libertinus-serif/files/libertinus-serif-latin-${weight}-${style}.woff2`,
          ),
        );
        return `@font-face{font-family:'Libertinus Serif';font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${data.toString("base64")}) format('woff2');}`;
      }),
    ]);
    let katexCss = await readFile(
      resolve(root, "node_modules/katex/dist/katex.min.css"),
      "utf8",
    );
    const urls = [
      ...new Set(
        [...katexCss.matchAll(/url\(([^)]+)\)/g)].map((m) =>
          m[1]!.replace(/["']/g, ""),
        ),
      ),
    ];
    for (const url of urls) {
      const font = await readFile(
        resolve(root, "node_modules/katex/dist", url),
      );
      const mime = url.endsWith(".woff2")
        ? "font/woff2"
        : url.endsWith(".woff")
          ? "font/woff"
          : "font/ttf";
      katexCss = katexCss
        .split(`url(${url})`)
        .join(`url(data:${mime};base64,${font.toString("base64")})`);
    }
    return { css: css!, fonts: fonts.join("\n"), katexCss };
  })());
}
export async function generatePdf(
  project: Project,
): Promise<{ buffer: Buffer; pages: number }> {
  const refs = referenceContext(project.content, project.scholarly);
  if (refs.problems.length) throw new ValidationError(refs.problems.join(" "));
  const styles = await assets();
  const browser = await chromium.launch({ timeout: 20_000 });
  const timer = setTimeout(() => {
    void browser.close();
  }, 60_000);
  try {
    const context = await browser.newContext({
      offline: true,
      javaScriptEnabled: false,
    });
    const requests: string[] = [];
    await context.route(/^https?:/, (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    await page.emulateMedia({ media: "print" });
    await page.setContent(
      renderDocument(
        asAcademicDocument(project),
        styles.css,
        styles.fonts,
        styles.katexCss,
      ),
      { waitUntil: "load" },
    );
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const settings = resolveStyle(project.presentation);
    const runningTexts = [
      ...(settings.headerEnabled
        ? [
            settings.headerLeft ?? "Memoria académica",
            settings.headerRight ?? project.cover.institution.slice(0, 42),
          ]
        : []),
      ...(settings.footerEnabled
        ? [settings.footerLeft ?? project.cover.author.slice(0, 42)]
        : []),
    ];
    const runningTextsFit = await page.evaluate(
      ({ texts, font, width }) => {
        const context = document.createElement("canvas").getContext("2d")!;
        context.font = `8pt "${font}"`;
        return texts.every((text) => context.measureText(text).width <= width);
      },
      {
        texts: runningTexts,
        font: settings.headingFont,
        width:
          ((((settings.orientation === "portrait" ? 210 : 297) -
            settings.marginLeftMm -
            settings.marginRightMm) *
            96) /
            25.4) *
          0.4,
      },
    );
    if (!runningTextsFit)
      throw new ValidationError(
        "La cabecera o el pie son demasiado largos para estos márgenes. Acorta sus textos o amplía la zona de escritura.",
      );
    const imagesValid = await page.evaluate(() =>
      [...document.images].every(
        (image) =>
          image.complete &&
          image.naturalWidth > 0 &&
          image.naturalHeight > 0 &&
          image.naturalWidth <= 1000 &&
          image.naturalHeight <= 1000,
      ),
    );
    if (!imagesValid)
      throw new ValidationError(
        "El logotipo no es una imagen válida. Sustitúyelo o quítalo antes de exportar.",
      );
    const overflow = await page.evaluate(() => {
      const article = document
        .querySelector("article")!
        .getBoundingClientRect();
      return [
        ...document.querySelectorAll<HTMLElement>("article *, .document-toc *"),
      ].some((element) => {
        const r = element.getBoundingClientRect();
        return (
          r.width > 0 &&
          (r.left < article.left - 2 || r.right > article.right + 2)
        );
      });
    });
    // Si la portada no cabe, se estrechan sus huecos y el logo antes de rechazarla.
    await page.evaluate(() => {
      const cover = document.querySelector<HTMLElement>(".cover");
      if (!cover) return;
      // Sin funciones con nombre: tsx les añade __name, que no existe en la página.
      const parts = [
        ...cover.querySelectorAll<HTMLElement>("p,h1,.cover-people,.cover-logo"),
      ];
      const rules: [string, string][] = [
        [".project-cover-title", "margin-top"],
        [".cover-people", "margin-top"],
        [".project-cover-date", "padding-top"],
        [".cover-logo", "margin-bottom"],
        [".cover-logo", "max-height"],
      ];
      const base = rules.flatMap(([selector, prop]) => {
        const element = cover.querySelector<HTMLElement>(selector);
        return element
          ? [
              {
                element,
                prop,
                px: parseFloat(getComputedStyle(element).getPropertyValue(prop)),
              },
            ]
          : [];
      });
      for (
        let fit = 0.75;
        fit >= 0 &&
        parts.some(
          (e) =>
            e.getBoundingClientRect().bottom >
            cover.getBoundingClientRect().bottom + 2,
        );
        fit -= 0.25
      )
        for (const { element, prop, px } of base)
          if (Number.isFinite(px))
            element.style.setProperty(
              prop,
              `${prop === "max-height" ? px * (0.4 + 0.6 * fit) : px * fit}px`,
            );
    });
    const coverOverflow = await page.evaluate(() => {
      const cover = document.querySelector<HTMLElement>(".cover")!;
      const box = cover.getBoundingClientRect();
      return [
        ...cover.querySelectorAll<HTMLElement>(
          "p,h1,.cover-people,.cover-logo",
        ),
      ].some((element) => {
        const r = element.getBoundingClientRect();
        return (
          r.height > 0 &&
          (r.bottom > box.bottom + 2 ||
            r.right > box.right + 2 ||
            r.left < box.left - 2)
        );
      });
    });
    const tallAcademic = await page.evaluate(
      (height) => {
        const available = (height * 96) / 25.4;
        const tallRows = [
          ...document.querySelectorAll<HTMLElement>(".academic-table tbody tr"),
        ].some((row) => {
          const table = row.closest("table")!;
          const head =
            table.querySelector("thead")?.getBoundingClientRect().height ?? 0;
          return row.getBoundingClientRect().height + head > available - 8;
        });
        const tallFigures = [
          ...document.querySelectorAll<HTMLElement>(".academic-object figure"),
        ].some(
          (figure) => figure.getBoundingClientRect().height > available - 8,
        );
        return tallRows || tallFigures;
      },
      (settings.orientation === "portrait" ? 297 : 210) -
        settings.marginTopMm -
        settings.marginBottomMm,
    );
    const tallEntry = await page.evaluate(
      (height) =>
        [
          ...document.querySelectorAll<HTMLElement>(
            ".document-toc li,.document-bibliography li",
          ),
        ].some(
          (item) =>
            item.getBoundingClientRect().height > (height * 96) / 25.4 - 8,
        ),
      (settings.orientation === "portrait" ? 297 : 210) -
        settings.marginTopMm -
        settings.marginBottomMm,
    );
    if (tallEntry)
      throw new ValidationError(
        "Una entrada del índice o de la bibliografía no cabe en una página. Acorta sus datos o ajusta el estilo antes de exportar.",
      );
    if (tallAcademic)
      throw new ValidationError(
        "Una fila, imagen o gráfica supera el alto disponible de la página. Reduce el contenido, el tamaño o los márgenes antes de exportar.",
      );
    if (coverOverflow)
      throw new Error(
        "Hay contenido de portada que no cabe en una página. Acorta el título o los datos de portada antes de exportar.",
      );
    if (overflow)
      throw new Error(
        "Hay contenido demasiado ancho para la página. Revisa el texto antes de exportar.",
      );
    if (requests.length)
      throw new Error("El documento intentó cargar un recurso externo.");
    const entries = project.scholarly.toc ? tocEntries(refs) : [];
    let previous: Map<string, number> | null = null;
    for (let pass = 0; pass < 6; pass++) {
      const buffer = await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        tagged: true,
        outline: true,
      });
      const actual = await inspectPdfPages(buffer);
      if (!entries.length) return { buffer, pages: actual.count };
      const labels = new Map<string, number>();
      for (const entry of entries) {
        const physical = actual.destinations.get(entry.anchor);
        if (physical === undefined)
          throw new ValidationError(
            "No se ha podido localizar un destino del índice en el PDF. Revisa los títulos antes de exportar.",
          );
        labels.set(
          entry.anchor,
          settings.numberStart +
            physical -
            (settings.firstPageUnnumbered ? 1 : 0),
        );
      }
      if (
        previous &&
        [...labels].every(([key, value]) => previous!.get(key) === value)
      )
        return { buffer, pages: actual.count };
      await page.evaluate(
        (values) => {
          for (const element of document.querySelectorAll<HTMLElement>(
            ".toc-page",
          )) {
            const number = values.find(
              ([anchor]) => anchor === element.dataset.anchor,
            )?.[1];
            if (number !== undefined) element.textContent = String(number);
          }
        },
        [...labels],
      );
      previous = labels;
    }
    throw new ValidationError(
      "La paginación del índice no se ha estabilizado. Revisa títulos y márgenes antes de exportar.",
    );
  } finally {
    clearTimeout(timer);
    await browser.close();
  }
}
