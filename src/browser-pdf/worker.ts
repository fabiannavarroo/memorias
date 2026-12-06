import type { Project } from "../domain/project.js";
import { generateBrowserPdf } from "./generate.js";
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Project>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
scope.onmessage = (event: MessageEvent<Project>) => {
  void generateBrowserPdf(event.data, (message) =>
    scope.postMessage({ type: "progress", message }),
  )
    .then(({ bytes, pages }) => {
      scope.postMessage({ type: "done", bytes, pages }, [bytes.buffer]);
    })
    .catch((error: unknown) => {
      scope.postMessage({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "No se ha podido generar el PDF en este navegador.",
      });
    });
};
