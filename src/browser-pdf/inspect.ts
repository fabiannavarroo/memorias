import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRef,
  PDFString,
  PDFHexString,
} from "pdf-lib";
export async function inspectBrowserPdf(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false }),
    pages = doc.getPages(),
    indices = new Map(pages.map((p, i) => [p.ref.toString(), i])),
    destinations = new Map<string, number>();
  function add(name: string, raw: unknown) {
    let value = raw;
    if (value instanceof PDFDict) value = value.lookup(PDFName.of("D"));
    if (value instanceof PDFArray) {
      const ref = value.get(0);
      if (ref instanceof PDFRef) {
        const page = indices.get(ref.toString());
        if (page !== undefined) destinations.set(name, page);
      }
    }
  }
  function tree(node: PDFDict, depth = 0) {
    if (depth > 32) throw Error("Destinos PDF demasiado anidados.");
    const names = node.lookup(PDFName.of("Names"));
    if (names instanceof PDFArray)
      for (let i = 0; i < names.size(); i += 2) {
        const key = names.get(i);
        if (key instanceof PDFString || key instanceof PDFHexString)
          add(key.decodeText(), doc.context.lookup(names.get(i + 1)));
      }
    const kids = node.lookup(PDFName.of("Kids"));
    if (kids instanceof PDFArray)
      for (let i = 0; i < kids.size(); i++) {
        const child = doc.context.lookup(kids.get(i));
        if (child instanceof PDFDict) tree(child, depth + 1);
      }
  }
  const dictionary = doc.catalog.lookup(PDFName.of("Dests"));
  if (dictionary instanceof PDFDict)
    for (const [key, value] of dictionary.entries())
      add(key.decodeText(), doc.context.lookup(value));
  const names = doc.catalog.lookup(PDFName.of("Names"));
  if (names instanceof PDFDict) {
    const dests = names.lookup(PDFName.of("Dests"));
    if (dests instanceof PDFDict) tree(dests);
  }
  return { pages: pages.length, destinations };
}
