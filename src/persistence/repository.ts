import type { SavedStyle } from "./styles.js";
import { Dexie, type EntityTable } from "dexie";
import { validateProject, type Project } from "../domain/project.js";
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
  }
}
export interface ProjectRepository {
  list(): Promise<Project[]>;
  get(id: string): Promise<Project>;
  create(project: Project): Promise<Project>;
  save(project: Project, expectedRevision: number): Promise<Project>;
}
export class LocalRepository implements ProjectRepository {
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
    return this.db.transaction(
      "rw",
      [this.db.documents, this.db.legacyBackups],
      async () => {
        const current = await this.db.documents.get(project.id);
        if (!current || current.revision !== expectedRevision)
          throw new ConflictError();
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
    );
  }
}
export const repository = new LocalRepository();
export function storageError(error: unknown): string {
  if (error instanceof ConflictError) return error.message;
  if (error instanceof Error && /quota/i.test(error.name + error.message))
    return "No queda espacio para guardar. Tus cambios siguen abiertos: descarga una copia editable antes de cerrar.";
  return "No se ha podido guardar en este dispositivo. Mantén esta ventana abierta, descarga una copia editable y vuelve a intentarlo.";
}
