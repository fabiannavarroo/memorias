import type { Project } from "../domain/project.js";
import { generateBrowserPdf, type BlockLayout } from "./generate.js";
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; project: Project }>) => void) | null;
  postMessage: (message: unknown) => void;
};
/** Maqueta el documento como el PDF de la web y devuelve dónde cae cada bloque. */
scope.onmessage = (event) => {
  const blocks: BlockLayout = {};
  void generateBrowserPdf(event.data.project, () => {}, blocks)
    .then(() => scope.postMessage({ id: event.data.id, blocks }))
    .catch(() => scope.postMessage({ id: event.data.id, blocks: null }));
};
