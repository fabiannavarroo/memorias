import type { Project } from "../domain/project.js";
export function requestBrowserPdf(
  project: Project,
  onProgress?: (message: string) => void,
  signal?: AbortSignal,
): Promise<{ blob: Blob; pages: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    const timeout = setTimeout(() => {
      done();
      reject(
        Error(
          "El PDF está tardando demasiado. Prueba con un documento más pequeño o cierra otras pestañas; tu contenido sigue guardado.",
        ),
      );
    }, 180000);
    function done() {
      clearTimeout(timeout);
      worker.terminate();
      signal?.removeEventListener("abort", abort);
    }
    function abort() {
      done();
      reject(new DOMException("Generación cancelada", "AbortError"));
    }
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = (
      event: MessageEvent<{
        type: string;
        message?: string;
        bytes?: Uint8Array<ArrayBuffer>;
        pages?: number;
      }>,
    ) => {
      if (event.data.type === "progress") {
        onProgress?.(event.data.message ?? "Preparando PDF…");
        return;
      }
      done();
      if (event.data.type === "done" && event.data.bytes && event.data.pages) {
        resolve({
          blob: new Blob([event.data.bytes], { type: "application/pdf" }),
          pages: event.data.pages,
        });
      } else
        reject(Error(event.data.message ?? "No se ha podido generar el PDF."));
    };
    worker.onerror = () => {
      done();
      reject(
        Error(
          "No se ha podido iniciar el generador PDF. Recarga la página y vuelve a intentarlo; tu documento sigue guardado.",
        ),
      );
    };
    worker.postMessage(project);
  });
}
