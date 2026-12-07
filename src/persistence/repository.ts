import type { SavedStyle } from "./styles.js";
import { Dexie, type EntityTable } from "dexie";
import { validateProject, type Project } from "../domain/project.js";
import {
  countWords,
  shouldSnapshot,
  VERSION_INTERVAL_MINUTES,
  versionsToPrune,
  type ProjectVersion,
} from "./versions.js";
export class ConflictError extends Error {
  constructor() {
    super(
      "Este documento cambió en otra pestaña. Tus cambios siguen aquí: descarga una copia antes de recargar.",
    );
  }
}
export class ProjectDatabase extends Dexie {
  documents!: EntityTable<Project, "id">;
  legacyBackups!: EntityTable<
    { id: string; original: unknown; preservedAt: string },
    "id"
  >;
  customStyles!: EntityTable<SavedStyle, "id">;
  versions!: EntityTable<ProjectVersion, "key">;
  constructor(name = "memorias-local") {
    super(name);
    this.version(1).stores({ documents: "id, updatedAt, title, deletedAt" });
    this.version(2).stores({
      documents: "id, updatedAt, title, deletedAt",
      legacyBackups: "id",
    });
    this.version(3).stores({
      documents: "id, updatedAt, title, deletedAt",
      legacyBackups: "id",
      customStyles: "id, name, updatedAt",
    });
    this.version(4).stores({
      documents: "id, updatedAt, title, deletedAt",
      legacyBackups: "id",
      customStyles: "id, name, updatedAt",
      versions: "++key, projectId, savedAt",
    });
  }
}
export interface ProjectRepository {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project>;
  create(project: Project): Promise<Project>;
  save(project: Project, expectedRevision: number): Promise<Project>;
}
export class LocalRepository implements ProjectRepository {
  /** Última comprobación del historial por documento, para no leerlo en cada guardado. */
  private checked = new Map<string, number>();
  constructor(public readonly db = new ProjectDatabase()) {}
  async list(): Promise<Project[]> {
    return (await this.db.documents.toArray()).map(validateProject);
  }
  async get(id: string): Promise<Project> {
    const project = await this.db.documents.get(id);
    if (!project)
      throw new Error(
        "No se ha encontrado este documento. Puedes buscarlo en la papelera o importar una copia.",
      );
    return validateProject(project);
  }
  async create(project: Project): Promise<Project> {
    const record = validateProject(project);
    await this.db.documents.add(record);
    return record;
  }
  async save(project: Project, expectedRevision: number): Promise<Project> {
    const validated = validateProject(project);
    let previous: Project | null = null;
    return this.db.transaction(
      "rw",
      [this.db.documents, this.db.legacyBackups],
      async () => {
        const current = await this.db.documents.get(project.id);
        if (!current || current.revision !== expectedRevision)
          throw new ConflictError();
        previous = current;
        const backupId =
          Number(current.schemaVersion) === 2
            ? current.id
            : `${current.id}:${Number(current.schemaVersion)}`;
        if (
          [2, 3, 4, 5].includes(Number(current.schemaVersion)) &&
          !(await this.db.legacyBackups.get(backupId))
        )
          await this.db.legacyBackups.add({
            id: backupId,
            original: current,
            preservedAt: new Date().toISOString(),
          });
        const next = { ...validated, revision: expectedRevision + 1 };
        await this.db.documents.put(next);
        return next;
      },
    ).then((next) => {
      // Se guarda el estado anterior al cambio: si el cambio fue un borrado
      // accidental, la copia conserva lo borrado. Nunca impide el guardado.
      if (previous) void this.snapshot(previous).catch(() => {});
      return next;
    });
  }
  /** Copias del historial de un documento, de la más reciente a la más antigua. */
  async versions(projectId: string): Promise<ProjectVersion[]> {
    const list = await this.db.versions
      .where("projectId")
      .equals(projectId)
      .toArray();
    return list.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
  /** Guarda una copia si ha pasado el intervalo y hay cambios (o si se fuerza). */
  async snapshot(
    project: Project,
    reason: ProjectVersion["reason"] = "auto",
  ): Promise<boolean> {
    const now = Date.now();
    if (
      reason === "auto" &&
      now - (this.checked.get(project.id) ?? 0) < VERSION_INTERVAL_MINUTES * 60_000
    )
      return false;
    this.checked.set(project.id, now);
    const list = await this.versions(project.id);
    if (reason === "auto" && !shouldSnapshot(list[0], project, now))
      return false;
    const version: ProjectVersion = {
      projectId: project.id,
      savedAt: new Date().toISOString(),
      reason,
      title: project.title,
      words: countWords(project),
      project,
    };
    const key = (await this.db.versions.add(version)) as number;
    const prune = versionsToPrune([{ ...version, key }, ...list]);
    if (prune.length) await this.db.versions.bulkDelete(prune);
    return true;
  }
  /** Una copia concreta, validada antes de usarla. */
  async version(key: number): Promise<ProjectVersion> {
    const version = await this.db.versions.get(key);
    if (!version) throw new Error("Esa copia ya no está en el historial.");
    return { ...version, project: validateProject(version.project) };
  }
}
export const repository = new LocalRepository();
export function storageError(error: unknown): string {
  if (error instanceof ConflictError) return error.message;
  if (error instanceof Error && /quota/i.test(error.name + error.message))
    return "No queda espacio para guardar. Tus cambios siguen abiertos: descarga una copia editable antes de cerrar.";
  return "No se ha podido guardar en este dispositivo. Mantén esta ventana abierta, descarga una copia editable y vuelve a intentarlo.";
}
