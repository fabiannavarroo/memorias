import {
  MAX_PROJECT_BYTES,
  validateProject,
  type Project,
  ValidationError,
  GENERIC_VALIDATION,
} from "../domain/project.js";
export function exportBackup(project: Project): string {
  return JSON.stringify({
    format: "memorias-project",
    formatVersion: 5,
    project: validateProject(project),
  });
}
export function importBackup(source: string): Project {
  if (new TextEncoder().encode(source).length > MAX_PROJECT_BYTES)
    throw new ValidationError("La copia supera el tamaño máximo de 8 MB.");
  let value: unknown;
  try {
    value = JSON.parse(source) as unknown;
  } catch {
    throw new ValidationError(
      "No se ha podido leer esta copia. El archivo debe haberse exportado desde Memorias.",
    );
  }
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ValidationError("Esta copia no es compatible.");
  const envelope = value as Record<string, unknown>;
  if (
    envelope.format !== "memorias-project" ||
    ![1, 2, 3, 4, 5].includes(Number(envelope.formatVersion)) ||
    typeof envelope.formatVersion !== "number" ||
    Object.keys(envelope).some(
      (k) => !["format", "formatVersion", "project"].includes(k),
    )
  )
    throw new ValidationError(
      "Esta versión de la copia no es compatible con la aplicación.",
    );
  if (
    envelope.formatVersion === 1 &&
    (envelope.project as Record<string, unknown> | null)?.schemaVersion !== 2
  )
    throw new ValidationError(
      "La versión del contenido no coincide con la copia.",
    );
  if (
    envelope.formatVersion === 2 &&
    (envelope.project as Record<string, unknown> | null)?.schemaVersion !== 3
  )
    throw new ValidationError(
      "La versión del contenido no coincide con la copia.",
    );
  if (
    envelope.formatVersion === 3 &&
    (envelope.project as Record<string, unknown> | null)?.schemaVersion !== 4
  )
    throw new ValidationError(
      "La versión del contenido no coincide con la copia.",
    );
  if (
    envelope.formatVersion === 4 &&
    (envelope.project as Record<string, unknown> | null)?.schemaVersion !== 5
  )
    throw new ValidationError(
      "La versión del contenido no coincide con la copia.",
    );
  if (
    envelope.formatVersion === 5 &&
    (envelope.project as Record<string, unknown> | null)?.schemaVersion !== 6
  )
    throw new ValidationError(
      "La versión del contenido no coincide con la copia.",
    );
  let project: Project;
  try {
    project = validateProject(envelope.project);
  } catch (e) {
    // Se nombra la causa concreta, si la validación la da.
    if (e instanceof ValidationError && e.message !== GENERIC_VALIDATION)
      throw new ValidationError(
        `La copia contiene datos no permitidos. ${e.message}`,
      );
    throw e;
  }
  return {
    ...project,
    id: crypto.randomUUID(),
    revision: 0,
    deletedAt: null,
    updatedAt: new Date().toISOString(),
  };
}
export function fileName(title: string, extension: string): string {
  return `${
    title
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
      .replace(/[. ]+$/, "")
      .slice(0, 100) || "documento"
  }.${extension}`;
}
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export function downloadBackup(project: Project): void {
  downloadBlob(
    new Blob([exportBackup(project)], { type: "application/json" }),
    fileName(project.title, "memorias"),
  );
}
