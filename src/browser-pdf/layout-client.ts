import type { Project } from "../domain/project.js";
import type { PageMap } from "../editor/pagination.js";
/**
 * Pide en segundo plano la maquetación del PDF de la web. Un único trabajador
 * se reutiliza; las respuestas antiguas se descartan.
 */
export function createLayoutClient() {
  let worker: Worker | null = null,
    sequence = 0;
  const pending = new Map<number, (map: PageMap | null) => void>();
  function start() {
    worker = new Worker(new URL("./layout-worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (
      event: MessageEvent<{ id: number; blocks: PageMap["blocks"] | null }>,
    ) => {
      const resolve = pending.get(event.data.id);
      pending.delete(event.data.id);
      resolve?.(event.data.blocks ? { blocks: event.data.blocks } : null);
    };
    worker.onerror = () => {
      for (const resolve of pending.values()) resolve(null);
      pending.clear();
      worker?.terminate();
      worker = null;
    };
  }
  return {
    layout(project: Project): Promise<PageMap | null> {
      if (!worker) start();
      const id = ++sequence;
      // Solo interesa la última petición.
      for (const [old, resolve] of pending) {
        if (old !== id) resolve(null);
      }
      pending.clear();
      return new Promise((resolve) => {
        pending.set(id, resolve);
        worker!.postMessage({ id, project });
      });
    },
    dispose() {
      worker?.terminate();
      worker = null;
      for (const resolve of pending.values()) resolve(null);
      pending.clear();
    },
  };
}
