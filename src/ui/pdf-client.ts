import { isStaticSite } from "./deployment.js";
import type { Project } from "../domain/project.js";
export async function requestPdf(
  project: Project,
  onProgress?: (message: string) => void,
  signal?: AbortSignal,
): Promise<{ blob: Blob; pages: number }> {
  if (isStaticSite) {
    const { requestBrowserPdf } = await import("../browser-pdf/client.js");
    return requestBrowserPdf(project, onProgress, signal);
  }
  let session: Response;
  try {
    session = await fetch("/api/session", signal ? { signal } : {});
  } catch {
    throw new Error(
      "El servicio local no responde. Vuelve a iniciar Memorias para exportar; tu documento permanece en este navegador.",
    );
  }
  if (!session.ok)
    throw new Error("No se ha podido conectar con el servicio PDF local.");
  const { token } = (await session.json()) as { token: string };
  const response = await fetch("/api/pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Memorias-Token": token },
    body: JSON.stringify(project),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(80_000)])
      : AbortSignal.timeout(80_000),
  });
  if (!response.ok) {
    const value = (await response
      .json()
      .catch(() => ({ error: "No se ha podido generar el PDF." }))) as {
      error: string;
    };
    throw new Error(value.error);
  }
  return {
    blob: await response.blob(),
    pages: Number(response.headers.get("X-Memorias-Pages")),
  };
}
