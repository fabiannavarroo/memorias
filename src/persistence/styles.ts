import { repository, type ProjectDatabase } from "./repository.js";
import {
  isTemplateId,
  type TemplateId,
  type Presentation,
} from "../templates/catalog.js";
import {
  resolveStyle,
  validateStyle,
  type DocumentStyle,
} from "../templates/style.js";
export interface SavedStyle {
  id: string;
  name: string;
  updatedAt: string;
  templateId: TemplateId;
  style: DocumentStyle;
}
export function styleName(name: string): string {
  const clean = name.trim();
  if (!clean || clean.length > 80 || /[\u0000-\u001f]/.test(clean))
    throw new Error("Escribe un nombre de estilo de entre 1 y 80 caracteres.");
  return clean;
}
export function validateSavedStyle(value: SavedStyle): SavedStyle {
  if (
    !/^[\w-]{1,80}$/.test(value.id) ||
    !isTemplateId(value.templateId) ||
    !Number.isFinite(Date.parse(value.updatedAt))
  )
    throw new Error("El estilo guardado no es compatible.");
  return {
    ...value,
    name: styleName(value.name),
    style: resolveStyle({
      templateId: value.templateId,
      coverId: "clasica",
      style: validateStyle(value.style),
    }),
  };
}
export class StyleRepository {
  constructor(private db: ProjectDatabase = repository.db) {}
  async list() {
    return (await this.db.customStyles.toArray())
      .map(validateSavedStyle)
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  }
  async create(name: string, presentation: Presentation): Promise<SavedStyle> {
    const record = validateSavedStyle({
      id: crypto.randomUUID(),
      name,
      updatedAt: new Date().toISOString(),
      templateId: presentation.templateId,
      style: resolveStyle(presentation),
    });
    await this.db.transaction("rw", this.db.customStyles, async () => {
      if ((await this.db.customStyles.count()) >= 100)
        throw new Error(
          "Puedes guardar hasta 100 estilos. Elimina uno antes de añadir otro.",
        );
      await this.db.customStyles.add(record);
    });
    return record;
  }
  async rename(id: string, name: string) {
    const clean = styleName(name);
    await this.db.transaction("rw", this.db.customStyles, async () => {
      const current = await this.db.customStyles.get(id);
      if (!current) throw new Error("Ese estilo ya no está disponible.");
      await this.db.customStyles.put(
        validateSavedStyle({
          ...current,
          name: clean,
          updatedAt: new Date().toISOString(),
        }),
      );
    });
  }
  async duplicate(id: string) {
    const current = await this.db.customStyles.get(id);
    if (!current) throw new Error("Ese estilo ya no está disponible.");
    return this.create(`${current.name.slice(0, 72)} · copia`, {
      templateId: current.templateId,
      coverId: "clasica",
      style: current.style,
    });
  }
  async remove(id: string) {
    await this.db.customStyles.delete(id);
  }
}
export const styleRepository = new StyleRepository();
