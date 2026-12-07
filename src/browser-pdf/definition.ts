import type {
  Content,
  ContentText,
  Style,
  TDocumentDefinitions,
  TableCell,
  Column,
} from "pdfmake/interfaces.js";
import type { Font } from "fontkit";
import {
  coverAuthors,
  type Project,
  type RichNode,
} from "../domain/project.js";
import {
  chartCanvas,
  flowLayout,
  figureLayout,
  type AcademicData,
  type FigureData,
} from "../academic/data.js";
import { pngSize } from "../domain/logo.js";
import {
  referenceContext,
  referenceText,
  blockAnchor,
  bibliographyAnchor,
} from "../scholarly/model.js";
import { entryAnchor, tocEntries } from "../scholarly/render.js";
import { resolveStyle } from "../templates/style.js";
import {
  DOUBLE_STRUCK_FONT,
  SYMBOL_FONT,
  fontNames,
  metricKey,
} from "./fonts.js";
import { symbolRuns } from "./symbols.js";
import type { MathSvg } from "./math.js";
export const mm = (value: number) => (value * 72) / 25.4;
export interface Prepared {
  math: Map<string, MathSvg>;
  charts: Map<string, string>;
  metrics: Map<string, Font>;
}
interface Part {
  text?: string;
  svg?: MathSvg;
  style: Style;
  link?: string;
  linkToDestination?: string;
}
export function browserDefinition(
  project: Project,
  prepared: Prepared,
  labels: Map<string, number>,
  /** 1 = portada normal; menos de 1 estrecha huecos y logo para que quepa. */
  coverFit = 1,
): TDocumentDefinitions {
  const s = resolveStyle(project.presentation),
    refs = referenceContext(project.content, project.scholarly),
    width =
      (s.orientation === "portrait" ? 595.28 : 841.89) -
      mm(s.marginLeftMm + s.marginRightMm),
    height =
      (s.orientation === "portrait" ? 841.89 : 595.28) -
      mm(s.marginTopMm + s.marginBottomMm);
  const bodyFont = fontNames[s.bodyFont],
    headingFont = fontNames[s.headingFont],
    captionFont = fontNames[s.captionFont],
    tableFont = fontNames[s.tableFont];
  const size = (n: RichNode) =>
    n.type === "heading"
      ? [s.h1SizePt, s.h2SizePt, s.h3SizePt][(n.attrs?.level ?? 1) - 1]!
      : s.bodySizePt;
  const font = (style: Style) =>
    prepared.metrics.get(
      metricKey(
        String(style.font ?? bodyFont),
        style.bold === true,
        style.italics === true,
      ),
    )!;
  const measure = (text: string, style: Style) =>
    (font(style).layout(text).advanceWidth / font(style).unitsPerEm) *
    Number(style.fontSize ?? s.bodySizePt);
  function textHeight(text: string, style: Style, available: number) {
    let lines = 0;
    for (const paragraph of text.split("\n")) {
      let used = 0;
      lines++;
      for (const word of paragraph.split(/(\s+)/).filter(Boolean)) {
        const w = measure(word, style);
        if (w > available) {
          for (const char of [...word]) {
            const n = measure(char, style);
            if (used + n > available && used) {
              lines++;
              used = 0;
            }
            used += n;
          }
        } else {
          if (used + w > available && used) {
            lines++;
            used = 0;
          }
          used += w;
        }
      }
    }
    const f = font(style);
    return (
      ((lines * (f.ascent - f.descent)) / f.unitsPerEm) *
      Number(style.fontSize ?? s.bodySizePt) *
      1.12
    );
  }
  /** Símbolos que la fuente del texto no tiene: se dibujan con la de KaTeX. */
  function withSymbols(
    text: string,
    style: Style,
  ): { text: string; style: Style }[] {
    const has = (name: string | null, cp: number) => {
      const f = name
        ? prepared.metrics.get(
            metricKey(name, style.bold === true, style.italics === true),
          )
        : font(style);
      // fontkit lo ofrece aunque sus tipos no lo declaren.
      return Boolean(
        (
          f as unknown as { hasGlyphForCodePoint?: (cp: number) => boolean }
        )?.hasGlyphForCodePoint?.(cp),
      );
    };
    return symbolRuns(text, has, SYMBOL_FONT, DOUBLE_STRUCK_FONT).map(
      (run) => ({
        text: run.text,
        style: {
          ...style,
          ...(run.font ? { font: run.font } : {}),
          ...(run.sup ? { sup: true } : {}),
          ...(run.sub ? { sub: true } : {}),
        },
      }),
    );
  }
  function parts(nodes: RichNode[], style: Style): Part[] {
    return nodes.flatMap<Part>((n) => {
      const next: Style = { ...style };
      let link: string | undefined, dest: string | undefined;
      for (const mark of n.marks ?? []) {
        if (mark.type === "bold") next.bold = true;
        if (mark.type === "italic") next.italics = true;
        if (mark.type === "underline") next.decoration = "underline";
        if (mark.type === "strike") next.decoration = "lineThrough";
        if (mark.type === "code") next.background = "#f0f1f3";
        if (mark.type === "textStyle") {
          const a = mark.attrs ?? {};
          if (a.color) next.color = a.color;
          if (a.backgroundColor) next.background = a.backgroundColor;
          if (a.fontSize) next.fontSize = parseInt(a.fontSize, 10);
        }
        if (mark.type === "link") {
          link = mark.attrs!.href!;
          next.color = s.linkColor;
          next.decoration = "underline";
        }
      }
      if (n.type === "inlineFormula") {
        const data = n.attrs!.data!;
        const svg = prepared.math.get(
          data.kind === "formula"
            ? `${Number(style.fontSize)}:false:${data.latex}`
            : "",
        );
        if (!svg) throw Error("Fórmula en línea no preparada.");
        return [{ svg, style: next }];
      }
      if (n.type === "citation" || n.type === "crossReference") {
        const target =
          n.type === "citation"
            ? project.scholarly.bibliography
              ? entryAnchor(n.attrs!.referenceId!)
              : undefined
            : refs.byId.get(n.attrs!.targetId!)?.anchor;
        return [
          {
            text: referenceText(n, refs),
            style: { ...next, color: s.linkColor },
            ...(target ? { linkToDestination: target } : {}),
          },
        ];
      }
      const value = n.type === "hardBreak" ? "\n" : (n.text ?? "");
      return withSymbols(value, next).map((run) => ({
        text: run.text,
        style: run.style,
        ...(link ? { link } : {}),
        ...(dest ? { linkToDestination: dest } : {}),
      }));
    });
  }
  function inline(
    nodes: RichNode[],
    style: Style,
    available: number,
    alignment: "left" | "right" | "center" | "justify",
    prefix = "",
  ): Content {
    const runs = parts(nodes, style);
    if (prefix) runs.unshift({ text: prefix, style });
    if (!runs.some((r) => r.svg))
      return {
        text: runs.map((r) => ({
          text: r.text ?? "",
          ...r.style,
          ...(r.link ? { link: r.link } : {}),
          ...(r.linkToDestination
            ? { linkToDestination: r.linkToDestination }
            : {}),
        })),
        ...style,
        alignment,
        lineHeight: s.lineHeight,
        preserveLeadingSpaces: true,
      };
    type Atom = { part: Part; width: number; space: boolean };
    const lines: Atom[][] = [[]];
    let used = 0;
    function append(atom: Atom) {
      if (atom.width > available + 0.1)
        throw Error(
          "Una fórmula en línea no cabe en el ancho disponible. Redúcela o colócala en bloque.",
        );
      if (used + atom.width > available && lines.at(-1)!.length) {
        lines.push([]);
        used = 0;
      }
      lines.at(-1)!.push(atom);
      used += atom.width;
    }
    for (const part of runs) {
      if (part.svg) {
        append({ part, width: part.svg.width, space: false });
        continue;
      }
      for (const word of (part.text ?? "")
        .split(/(\n|[^\S\n]+|[^\s]+)/u)
        .filter(Boolean)) {
        if (word === "\n") {
          lines.push([]);
          used = 0;
          continue;
        }
        const w = measure(word, part.style);
        if (w <= available)
          append({
            part: { ...part, text: word },
            width: w,
            space: /^\s+$/.test(word),
          });
        else
          for (const char of [...word])
            append({
              part: { ...part, text: char },
              width: measure(char, part.style),
              space: false,
            });
      }
    }
    return {
      stack: lines.map((atoms, index) => {
        while (atoms.length && atoms[0]!.space) atoms.shift();
        while (atoms.length && atoms.at(-1)!.space) atoms.pop();
        if (!atoms.length)
          return { text: " ", fontSize: Number(style.fontSize) };
        const natural = atoms.reduce((v, a) => v + a.width, 0),
          spaces = atoms.filter((a) => a.space).length,
          extra =
            alignment === "justify" && index < lines.length - 1 && spaces
              ? (available - natural) / spaces
              : 0;
        const asc = Math.max(
            ...atoms.map(
              (a) =>
                a.part.svg?.ascent ??
                (font(a.part.style).ascent / font(a.part.style).unitsPerEm) *
                  Number(a.part.style.fontSize),
            ),
          ),
          des = Math.max(
            ...atoms.map((a) =>
              a.part.svg
                ? a.part.svg.height - a.part.svg.ascent
                : (-font(a.part.style).descent /
                    font(a.part.style).unitsPerEm) *
                  Number(a.part.style.fontSize),
            ),
          );
        return {
          columns: atoms.map((a) => {
            const p = a.part;
            const ascent =
              p.svg?.ascent ??
              (font(p.style).ascent / font(p.style).unitsPerEm) *
                Number(p.style.fontSize);
            return p.svg
              ? {
                  svg: p.svg.svg,
                  width: a.width,
                  margin: [0, asc - ascent, 0, 0],
                }
              : {
                  text: p.text ?? "",
                  ...p.style,
                  width: a.width + (a.space ? extra : 0),
                  noWrap: true,
                  preserveLeadingSpaces: true,
                  preserveTrailingSpaces: true,
                  lineHeight: 1,
                  ...(p.link ? { link: p.link } : {}),
                  ...(p.linkToDestination
                    ? { linkToDestination: p.linkToDestination }
                    : {}),
                  margin: [0, asc - ascent, 0, 0],
                };
          }),
          columnGap: 0,
          margin: [
            alignment === "right"
              ? available - natural
              : alignment === "center"
                ? (available - natural) / 2
                : 0,
            0,
            0,
            Math.max(0, Number(style.fontSize) * s.lineHeight - asc - des),
          ],
        };
      }),
    } as Content;
  }
  function setAnchor(content: Content, id: string): boolean {
    if (!content || typeof content !== "object") return false;
    if (Array.isArray(content)) return content.some((c) => setAnchor(c, id));
    if ("text" in content) {
      (content as { id?: string }).id = id;
      return true;
    }
    if ("stack" in content) return content.stack.some((c) => setAnchor(c, id));
    if ("columns" in content)
      return content.columns.some((c) => setAnchor(c, id));
    return false;
  }
  const caption = (text: string): ContentText => ({
    text,
    font: captionFont,
    fontSize: 10,
    italics: true,
    color: s.captionColor,
    margin: [0, 5, 0, 8],
    lineHeight: 1.15,
  });
  /** Figuras que `flow` coloca con texto al lado (su ancho ya viene dado). */
  const floatingIds = new Set<string>();
  function academic(
    data: AcademicData,
    id: string,
    available: number,
  ): Content {
    const target = refs.byId.get(id),
      prefix = target?.prefix ?? "",
      anchor = blockAnchor(id);
    if (data.kind === "formula") {
      const math = prepared.math.get(`${s.bodySizePt}:true:${data.latex}`)!;
      const scale = Math.min(1, available / math.width);
      if (scale < 0.6)
        throw Error(
          "Una fórmula es demasiado ancha. Divídela en varias líneas antes de exportar.",
        );
      if (math.height * scale > height - 12)
        throw Error("Una fórmula supera el alto de la página.");
      return {
        svg: math.svg,
        width: math.width * scale,
        alignment: "center",
        margin: [0, 8, 0, 12],
      };
    }
    if (data.kind === "image" || data.kind === "chart") {
      const layout = figureLayout(data),
        floating = floatingIds.has(id);
      const label = [prefix, data.caption].filter(Boolean).join(" ");
      const cap: Content = label
        ? { ...caption(label), id: anchor, alignment: layout.captionAlign }
        : { text: "\u200B", id: anchor, fontSize: 0.01 };
      // Con texto al lado, `available` ya es el ancho de la figura.
      const figureWidth = floating
        ? available
        : (available * layout.width) / 100;
      const capHeight = label
        ? textHeight(
            label,
            { font: captionFont, fontSize: 10, italics: true },
            figureWidth,
          ) + 16
        : 0;
      const offset = floating
        ? 0
        : layout.align === "center"
          ? (available - figureWidth) / 2
          : layout.align === "right"
            ? available - figureWidth
            : 0;
      let body: Content;
      if (data.kind === "image") {
        const remaining = height - capHeight - 24;
        if (remaining < 20)
          throw Error(
            "El pie de una imagen no cabe en una página. Acórtalo o aumenta el ancho de la imagen.",
          );
        body = { image: data.image.dataUrl, fit: [figureWidth, remaining] };
      } else {
        const canvas = chartCanvas(data);
        if (
          (figureWidth * canvas.height) / canvas.width + capHeight >
          height - 24
        )
          throw Error(
            "La gráfica y su pie no caben en una página. Reduce el pie o modifica los márgenes.",
          );
        body = { svg: prepared.charts.get(id)!, width: figureWidth };
      }
      return {
        columns: [
          ...(offset > 0 ? [{ width: offset, text: "" }] : []),
          { width: figureWidth, stack: [body, cap] },
        ],
        unbreakable: true,
        margin: floating ? [0, 2, 0, 8] : [0, 8, 0, 6],
      } as Content;
    }
    const title = [prefix, data.title].filter(Boolean).join(" "),
      headRows = (title ? 1 : 0) + (data.header ? 1 : 0);
    const lineSpace =
      s.tableStyle === "grid" ? (data.widths.length + 1) * 0.5 : 0;
    const widths = data.widths.map(
      (p) => ((available - 10 * data.widths.length - lineSpace) * p) / 100,
    );
    const rowHeights = data.cells.map(
      (row, index) =>
        Math.max(
          ...row.map((cell, col) =>
            textHeight(
              cell,
              {
                font: tableFont,
                fontSize: Math.min(10, s.bodySizePt),
                bold: data.header && index === 0,
              },
              widths[col]!,
            ),
          ),
        ) + 7,
    );
    const headerHeight =
      (title
        ? textHeight(
            title,
            { font: captionFont, fontSize: 10, italics: true },
            available - 10,
          ) + 10
        : 0) + (data.header ? rowHeights[0]! : 0);
    if (
      headerHeight > height - 24 ||
      rowHeights
        .slice(data.header ? 1 : 0)
        .some((h) => h + headerHeight > height - 24)
    )
      throw Error(
        "Una fila o cabecera de tabla supera el alto de la página. Reduce su contenido o ajusta el estilo.",
      );
    const body: TableCell[][] = [];
    if (title)
      body.push([
        {
          ...caption(title),
          id: anchor,
          colSpan: data.cells[0]!.length,
          margin: [0, 4, 0, 5],
        },
        ...Array.from({ length: data.cells[0]!.length - 1 }, () => ({
          text: "",
        })),
      ]);
    data.cells.forEach((row, index) =>
      body.push(
        row.map((text, col) => ({
          text,
          font: tableFont,
          fontSize: Math.min(10, s.bodySizePt),
          alignment: data.aligns[col]!,
          bold: data.header && index === 0,
          fillColor:
            data.header && index === 0
              ? s.tableHeaderColor
              : s.tableStyle === "striped" && index % 2 === 0
                ? "#f4f5f7"
                : undefined,
          margin: [0, 3, 0, 3],
        })),
      ),
    );
    return {
      stack: [
        {
          table: {
            widths,
            body,
            headerRows: headRows,
            keepWithHeaderRows:
              data.cells.length > (data.header ? 1 : 0) ? 1 : 0,
            dontBreakRows: true,
          },
          layout: {
            hLineWidth: (i, node) =>
              s.tableStyle === "grid"
                ? 0.5
                : i === headRows || i === node.table.body.length
                  ? 0.6
                  : 0,
            vLineWidth: () => (s.tableStyle === "grid" ? 0.5 : 0),
            hLineColor: () => s.tableBorderColor,
            vLineColor: () => s.tableBorderColor,
            paddingLeft: () => 5,
            paddingRight: () => 5,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        },
        ...(data.caption
          ? [
              {
                text: data.caption,
                font: captionFont,
                fontSize: 9,
                color: s.captionColor,
                margin: [0, 4, 0, 10],
              },
            ]
          : []),
      ],
      margin: [0, 6, 0, 8],
    } as Content;
  }
  /**
   * Marca de maquetación: un estilo inexistente que pdfmake ignora al dibujar
   * pero conserva al informar de dónde cae cada nodo (vista por páginas).
   */
  function block(n: RichNode, available: number, gapAfter = true): Content {
    const content = blockContent(n, available, gapAfter),
      id = n.attrs?.id;
    return id &&
      content &&
      typeof content === "object" &&
      !Array.isArray(content)
      ? ({ stack: [content], style: `mem-layout-${id}` } as Content)
      : content;
  }
  function blockContent(
    n: RichNode,
    available: number,
    gapAfter = true,
  ): Content {
    const id = n.attrs?.id,
      anchor = id ? blockAnchor(id) : undefined;
    if (n.type === "academicBlock")
      return academic(n.attrs!.data!, id!, available);
    if (n.type === "pageBreak") return { text: "", pageBreak: "before" };
    if (n.type === "horizontalRule")
      return {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: available,
            y2: 0,
            lineWidth: 0.5,
            lineColor: s.ruleColor,
          },
        ],
        margin: [0, 8, 0, 8],
      };
    if (n.type === "bulletList" || n.type === "orderedList") {
      const items = (n.content ?? []).map((child) => ({
        stack: (child.content ?? []).map((c) => block(c, available - 18)),
        margin: [0, 0, 0, 4] as [number, number, number, number],
      }));
      return n.type === "bulletList"
        ? { ul: items, margin: [0, 0, 0, 8] }
        : { ol: items, start: n.attrs?.start ?? 1, margin: [0, 0, 0, 8] };
    }
    if (n.type === "blockquote")
      return {
        stack: (n.content ?? []).map((c) => block(c, available - 18)),
        margin: [18, 6, 0, 8],
        italics: true,
      };
    if (n.type === "codeBlock")
      return {
        text: n.content?.map((c) => c.text ?? "").join("") ?? "",
        font: bodyFont,
        fontSize: Math.min(10, s.bodySizePt),
        background: "#f3f4f6",
        preserveLeadingSpaces: true,
        margin: [8, 7, 8, 10],
      };
    const heading = n.type === "heading",
      level = n.attrs?.level ?? 1;
    const content = inline(
      n.content ?? [],
      {
        font: heading ? headingFont : bodyFont,
        fontSize: size(n),
        color: heading
          ? level === 1
            ? s.titleColor
            : s.subtitleColor
          : s.textColor,
        ...(heading ? { bold: true } : {}),
      },
      available,
      n.attrs?.textAlign ?? (heading ? "left" : s.alignment),
      heading && id && refs.headings.has(id) ? `${refs.headings.get(id)} ` : "",
    );
    if (anchor) setAnchor(content, anchor);
    return {
      stack: [content],
      ...(heading ? { headlineLevel: level } : {}),
      margin: heading
        ? [0, s.sectionGapPt, 0, 8]
        : [0, 0, 0, gapAfter ? s.paragraphGapPt : 0],
    } as Content;
  }
  /** Texto plano de un contenido en línea; cada átomo cuenta como un carácter. */
  const flatText = (nodes: RichNode[]) =>
    nodes
      .map((n) =>
        n.type === "text"
          ? (n.text ?? "")
          : n.type === "hardBreak"
            ? "\n"
            : "M",
      )
      .join("");
  /** Parte un contenido en línea en el carácter `at`. */
  function splitInline(
    nodes: RichNode[],
    at: number,
  ): [RichNode[], RichNode[]] {
    const head: RichNode[] = [],
      tail: RichNode[] = [];
    let pos = 0;
    for (const n of nodes) {
      const len = n.type === "text" ? (n.text ?? "").length : 1;
      if (pos + len <= at) head.push(n);
      else if (pos >= at) tail.push(n);
      else {
        head.push({ ...n, text: n.text!.slice(0, at - pos) });
        tail.push({ ...n, text: n.text!.slice(at - pos) });
      }
      pos += len;
    }
    // La parte que sigue debajo no empieza por espacios.
    while (tail[0]?.type === "text" && !tail[0].text!.trimStart()) tail.shift();
    if (tail[0]?.type === "text")
      tail[0] = { ...tail[0], text: tail[0].text!.trimStart() };
    return [head, tail];
  }
  /** Carácter donde termina la línea `lines` al escribir `text` en `available`. */
  function cutAfterLines(
    text: string,
    style: Style,
    available: number,
    lines: number,
  ): number {
    let line = 1,
      used = 0,
      index = 0;
    for (const word of text.split(/(\s+)/)) {
      if (!word) continue;
      if (word.includes("\n")) {
        line += word.split("\n").length - 1;
        used = 0;
      } else {
        const w = measure(word, style);
        if (used + w > available && used && !/^\s+$/.test(word)) {
          line++;
          used = 0;
        }
        if (line > lines) return index;
        used += w;
      }
      index += word.length;
    }
    return text.length;
  }
  /** Alto que ocupa una figura con texto al lado, dibujada a `figureWidth`. */
  function figureHeight(data: FigureData, id: string, figureWidth: number) {
    const prefix = refs.byId.get(id)?.prefix ?? "";
    const label = [prefix, data.caption].filter(Boolean).join(" ");
    const cap = label
      ? textHeight(
          label,
          { font: captionFont, fontSize: 10, italics: true },
          figureWidth,
        ) + 16
      : 0;
    let body: number;
    if (data.kind === "image") {
      const px = pngSize(data.image.dataUrl);
      body = Math.min((figureWidth * px.height) / px.width, height - cap - 24);
    } else {
      const canvas = chartCanvas(data);
      body = (figureWidth * canvas.height) / canvas.width;
    }
    return body + cap + 10;
  }
  /**
   * Bloques del documento. Las figuras con texto al lado van en columnas: la
   * figura a un lado y, al otro, los párrafos que caben a su altura; el último
   * se parte y sigue a todo el ancho por debajo, como al rodear el texto.
   */
  function flow(nodes: RichNode[], available: number): Content[] {
    const out: Content[] = [];
    const { floats, clear } = flowLayout(nodes);
    for (const i of floats.keys())
      floatingIds.add(String(nodes[i]!.attrs?.id ?? ""));
    const GAP = 14;
    let i = 0;
    while (i < nodes.length) {
      if (!floats.has(i)) {
        out.push(block(nodes[i]!, available));
        i++;
        continue;
      }
      const run: {
        node: RichNode;
        data: FigureData;
        side: "left" | "right";
        width: number;
      }[] = [];
      while (i < nodes.length && floats.has(i)) {
        const f = floats.get(i)!;
        run.push({
          node: nodes[i]!,
          data: nodes[i]!.attrs!.data as FigureData,
          side: f.float,
          width: (available * f.width) / 100,
        });
        i++;
      }
      const column = (f: (typeof run)[number]) =>
        ({
          width: f.width,
          stack: [
            {
              ...(block(f.node, f.width - GAP) as object),
              margin: f.side === "left" ? [0, 0, GAP, 0] : [GAP, 0, 0, 0],
            },
          ],
        }) as Column;
      const used = run.reduce((sum, f) => sum + f.width, 0);
      const tall = Math.max(
        ...run.map((f) =>
          figureHeight(f.data, String(f.node.attrs!.id), f.width - GAP),
        ),
      );
      const beside: Content[] = [];
      let rest: RichNode | null = null;
      if (!clear.has(i)) {
        const textWidth = available - used;
        let remaining = tall;
        while (i < nodes.length && nodes[i]!.type === "paragraph") {
          const n = nodes[i]!;
          const style: Style = { font: bodyFont, fontSize: size(n) };
          const text = flatText(n.content ?? []);
          const lineHeight = textHeight("M", style, textWidth) * s.lineHeight;
          if (remaining < lineHeight) break;
          const h = textHeight(text, style, textWidth) * s.lineHeight;
          if (h <= remaining) {
            beside.push(block(n, textWidth));
            remaining -= h + s.paragraphGapPt;
            i++;
            continue;
          }
          const cut = cutAfterLines(
            text,
            style,
            textWidth,
            Math.floor(remaining / lineHeight),
          );
          if (cut > 0 && cut < text.length) {
            const [head, tail] = splitInline(n.content ?? [], cut);
            beside.push(block({ ...n, content: head }, textWidth, false));
            const { id: _drop, ...attrs } = n.attrs ?? {};
            rest = tail.length ? { ...n, attrs, content: tail } : null;
            i++;
          }
          break;
        }
      }
      out.push({
        columns: [
          ...run.filter((f) => f.side === "left").map(column),
          { width: "*", stack: beside.length ? beside : [{ text: "" }] },
          ...run.filter((f) => f.side === "right").map(column),
        ],
        columnGap: 0,
        unbreakable: true,
        margin: [0, 4, 0, beside.length ? 0 : 6],
      } as Content);
      if (rest) out.push(block(rest, available));
    }
    return out;
  }
  const cover = project.cover,
    center = project.presentation.coverId === "clasica",
    modern = project.presentation.coverId === "moderna";
  const gap = (n: number) => Math.round(n * coverFit),
    logoFit = ((cover.logoSize ?? 100) / 100) * (0.4 + 0.6 * coverFit);
  // La portada copia la del editor (document.css): mismo color, tipografía,
  // tamaños y línea, para que se exporte tal como se ve.
  const ink = s.coverColor,
    align = center ? "center" : "left",
    plain = !center && !modern;
  const line = (
    text: string,
    fontSize: number,
    lineHeight: number,
    margin: [number, number, number, number],
    extra: Record<string, unknown> = {},
  ): Content =>
    ({
      text,
      font: headingFont,
      fontSize,
      lineHeight,
      color: ink,
      alignment: align,
      margin,
      ...extra,
    }) as Content;
  const coverRows: Content[] = [];
  if (cover.logo)
    coverRows.push({
      image: cover.logo.dataUrl,
      fit: [mm(45) * logoFit, mm(30) * logoFit],
      alignment: align,
      margin: [0, 0, 0, gap(mm(6))],
    });
  if (cover.institution)
    coverRows.push(
      line(cover.institution, center ? 17 : 14, 1.25, [0, 0, 0, 8]),
    );
  const school = [cover.school, cover.degree, cover.subject]
    .filter(Boolean)
    .join("\n");
  if (school) coverRows.push(line(school, 11, 1.4, [0, 0, 0, 0]));
  // Marca invisible de inicio de portada: conserva el espacio sobre el título.
  coverRows.push({
    text: "\u200B",
    fontSize: 0.01,
    margin: [0, gap(mm(center ? 24 : plain ? 38 : 28)), 0, 0],
    id: "mem-cover-start",
  });
  coverRows.push(
    line(project.title, modern ? 29 : 25, 1.2, [0, 0, 0, 10], { bold: true }),
  );
  if (cover.subtitle)
    coverRows.push(line(cover.subtitle, 14, 1.35, [0, 0, 0, 0]));
  // Línea decorativa: centrada en la clásica, corta y gruesa en las otras.
  const rule = mm(center ? 85 : plain ? 28 : 35);
  coverRows.push({
    canvas: [
      {
        type: "line",
        x1: 0,
        y1: 0,
        x2: rule,
        y2: 0,
        lineWidth: center ? 0.6 : 2,
        lineColor: s.ruleColor,
      },
    ],
    margin: [center ? Math.max(0, (width - rule) / 2) : 0, 12, 0, 0],
  });
  const authors = coverAuthors(cover.author);
  const details = [
    cover.tutor ? `Profesor o tutor: ${cover.tutor}` : "",
    cover.studentId ? `Identificador de estudiante: ${cover.studentId}` : "",
    cover.group ? `Grupo: ${cover.group}` : "",
    cover.academicYear ? `Curso académico: ${cover.academicYear}` : "",
  ].filter(Boolean);
  if (authors.length || details.length)
    coverRows.push({
      stack: [
        ...(authors.length
          ? [line(authors.join("\n"), 13, 1.45, [0, 0, 0, 0])]
          : []),
        ...details.map((d) => line(d, 10, 1.4, [0, 6, 0, 0])),
      ],
      margin: [0, gap(mm(18)), 0, 0],
    });
  // La fecha va al pie de la portada, como en el editor. En el flujo queda un
  // hueco de su altura: si no cabe en la primera página, la portada no cabe.
  coverRows.push(
    line("\u200B", 11, 1.2, [0, gap(mm(10)), 0, 0], { id: "mem-cover-end" }),
  );
  if (cover.date) {
    const coverHeight = Math.min(mm(245), height - mm(2)),
      inset = modern ? mm(16) : 0;
    coverRows.push({
      ...(line(cover.date, 11, 1.2, [0, 0, 0, 0]) as object),
      absolutePosition: {
        x: mm(s.marginLeftMm) + inset,
        y: mm(s.marginTopMm) + coverHeight - mm(modern ? 8 : 6) - 14,
      },
      width: width - inset,
    } as Content);
  }
  const contents: Content[] = [
    {
      stack: coverRows,
      pageBreak: "after",
      margin: [
        modern ? mm(16) : 0,
        gap(mm(modern ? 14 : center ? 20 : 10)),
        0,
        0,
      ],
    },
  ];
  if (project.scholarly.toc) {
    const rows = tocEntries(refs).map((entry) => [
      {
        text: entry.title,
        font: bodyFont,
        fontSize: 10,
        margin: [(entry.level - 1) * 12, 3, 8, 3],
        linkToDestination: entry.anchor,
      },
      {
        text: String(labels.get(entry.anchor) ?? "—"),
        font: bodyFont,
        fontSize: 10,
        alignment: "right",
        margin: [0, 3, 0, 3],
        linkToDestination: entry.anchor,
      },
    ]);
    contents.push({
      stack: [
        {
          text: "Índice de contenidos",
          font: headingFont,
          fontSize: s.h1SizePt,
          bold: true,
          color: s.titleColor,
          margin: [0, 0, 0, 18],
        },
        ...(rows.length
          ? [
              {
                table: { widths: ["*", 44], body: rows, dontBreakRows: true },
                layout: "noBorders",
              },
            ]
          : [{ text: "Añade títulos al documento para generar el índice." }]),
      ],
      pageBreak: "after",
    } as Content);
  }
  contents.push(...flow(project.content.content ?? [], width));
  if (project.scholarly.bibliography && project.scholarly.references.length) {
    contents.push({
      text: "Bibliografía",
      id: bibliographyAnchor,
      font: headingFont,
      fontSize: s.h1SizePt,
      bold: true,
      color: s.titleColor,
      pageBreak: "before",
      margin: [0, 0, 0, 14],
    });
    project.scholarly.references.forEach((r, i) => {
      const text =
        [r.author, r.title, r.year, r.publication].filter(Boolean).join(". ") +
        ".";
      const entryHeight =
        textHeight(
          text,
          { font: bodyFont, fontSize: s.bodySizePt },
          width - 28,
        ) +
        (r.url
          ? textHeight(
              r.url,
              { font: bodyFont, fontSize: s.bodySizePt },
              width - 28,
            ) + 3
          : 0) +
        (r.doi
          ? textHeight(
              `DOI: ${r.doi}`,
              { font: bodyFont, fontSize: s.bodySizePt },
              width - 28,
            ) + 3
          : 0);
      if (entryHeight > height - 24)
        throw Error(
          "Una referencia bibliográfica no cabe en una página. Acorta sus datos o ajusta el estilo.",
        );
      contents.push({
        columns: [
          { text: `[${i + 1}]`, width: 28 },
          {
            width: "*",
            stack: [
              { text, id: entryAnchor(r.id) },
              ...(r.url
                ? [
                    {
                      text: r.url,
                      link: r.url,
                      color: s.linkColor,
                      decoration: "underline",
                      margin: [0, 3, 0, 0],
                    },
                  ]
                : []),
              ...(r.doi
                ? [
                    {
                      text: `DOI: ${r.doi}`,
                      link: `https://doi.org/${r.doi}`,
                      color: s.linkColor,
                      margin: [0, 3, 0, 0],
                    },
                  ]
                : []),
            ],
          },
        ],
        unbreakable: true,
        margin: [0, 0, 0, 10],
      } as Content);
    });
  }
  const printed = (physical: number) =>
    s.numberStart + physical - 1 - (s.firstPageUnnumbered ? 1 : 0);
  const band = (current: number, footer: boolean): Content => {
    if (current === 1) {
      if (!footer || s.firstPageUnnumbered || s.numberPosition === "none")
        return "";
      return {
        text: `pág. ${printed(current)}`,
        font: bodyFont,
        fontSize: 9,
        alignment: s.numberPosition,
        margin: [mm(s.marginLeftMm), 10, mm(s.marginRightMm), 0],
      };
    }
    if (footer ? !s.footerEnabled : !s.headerEnabled) return "";
    const left = footer
        ? (s.footerLeft ?? authors.join(", "))
        : (s.headerLeft ?? "Memoria académica"),
      right = footer ? "" : (s.headerRight ?? cover.institution);
    const fontSize = 8;
    const columnWidth = (width - 12) / 2;
    for (const value of [left, right])
      if (measure(value, { font: bodyFont, fontSize }) > columnWidth)
        throw Error(
          "La cabecera o el pie no cabe. Acorta su texto o amplía los márgenes.",
        );
    const row: Column[] = [
      { text: left, width: "*", alignment: "left" },
      { text: right, width: "*", alignment: "right" },
    ];
    if (footer && s.numberPosition !== "none") {
      const text = `pág. ${printed(current)}`;
      if (s.numberPosition === "right")
        row[1] = { text, width: "*", alignment: "right" };
      else if (s.numberPosition === "left")
        row[0] = {
          text: left ? `${text} · ${left}` : text,
          width: "*",
          alignment: "left",
        };
      else row.splice(1, 0, { text, width: "*", alignment: "center" });
    }
    return {
      stack: footer
        ? [
            {
              canvas: [
                {
                  type: "line",
                  x1: 0,
                  y1: 0,
                  x2: width,
                  y2: 0,
                  lineWidth: 0.4,
                  lineColor: s.ruleColor,
                },
              ],
              margin: [0, 0, 0, 6],
            },
            { columns: row, columnGap: 12 },
          ]
        : [
            { columns: row, columnGap: 12 },
            {
              canvas: [
                {
                  type: "line",
                  x1: 0,
                  y1: 0,
                  x2: width,
                  y2: 0,
                  lineWidth: 0.4,
                  lineColor: s.ruleColor,
                },
              ],
              margin: [0, 6, 0, 0],
            },
          ],
      font: bodyFont,
      fontSize,
      color: footer ? s.footerColor : s.headerColor,
      margin: [
        mm(s.marginLeftMm),
        footer ? 9 : Math.max(6, mm(s.marginTopMm) - 28),
        mm(s.marginRightMm),
        0,
      ],
    } as Content;
  };
  return {
    pageSize: "A4",
    pageOrientation: s.orientation,
    pageMargins: [
      mm(s.marginLeftMm),
      mm(s.marginTopMm),
      mm(s.marginRightMm),
      mm(s.marginBottomMm),
    ],
    defaultStyle: {
      font: bodyFont,
      fontSize: s.bodySizePt,
      color: s.textColor,
    },
    content: contents,
    background: (p): Content =>
      ({
        stack: [
          ...(p === 1 && modern
            ? [
                // Franja de la portada moderna, como el borde del editor.
                {
                  canvas: [
                    {
                      type: "rect",
                      x: mm(s.marginLeftMm),
                      y: mm(s.marginTopMm),
                      w: mm(4),
                      h: Math.min(mm(245), height - mm(2)),
                      color: s.coverColor,
                    },
                  ],
                },
              ]
            : []),
          band(p, false),
        ],
        absolutePosition: { x: 0, y: 0 },
      }) as Content,
    footer: (p) => band(p, true),
    info: {
      title: project.title,
      author: coverAuthors(cover.author).join(", "),
      creator: "Memorias · PDF generado en el navegador",
      subject: "Documento académico",
    },
    pageBreakBefore: (node, queries) =>
      Boolean(
        node.headlineLevel && queries.getFollowingNodesOnPage().length === 0,
      ),
  };
}
