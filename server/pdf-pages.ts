import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
/** Read actual Chromium named destinations; never infer pagination from screen geometry. */
export async function inspectPdfPages(
  bytes: Uint8Array,
): Promise<{ count: number; destinations: Map<string, number> }> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false }),
    pages = doc.getPages(),
    indices = new Map(pages.map((p, i) => [p.ref.toString(), i])),
    destinations = new Map<string, number>();
  const dests = doc.catalog.lookup(PDFName.of("Dests"));
  if (dests instanceof PDFDict)
    for (const [key, value] of dests.entries()) {
      const array = doc.context.lookup(value);
      if (array instanceof PDFArray) {
        const ref = array.get(0);
        if (ref instanceof PDFRef) {
          const page = indices.get(ref.toString());
          if (page !== undefined) destinations.set(key.decodeText(), page);
        }
      }
    }
  return { count: pages.length, destinations };
}
