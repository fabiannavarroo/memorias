import type { LocalLogo } from "../domain/logo.js";
import { readLogo } from "../transfer/logo.js";
import type { InstitutionId } from "./catalog.js";
import uc3m from "./logos/uc3m.png";
import upm from "./logos/upm.png";
import ucm from "./logos/ucm.png";
import uam from "./logos/uam.png";
import urjc from "./logos/urjc.png";
import uah from "./logos/uah.png";
/**
 * Logotipos incluidos, servidos desde el propio sitio. Su origen y licencia
 * constan en docs/licencias.md; siguen siendo marcas de cada universidad.
 */
const LOGOS: Record<Exclude<InstitutionId, "custom">, string> = {
  uc3m,
  upm,
  ucm,
  uam,
  urjc,
  uah,
};
const SUFFIX = " · logotipo incluido";
/** Nombre con el que se guarda un logotipo del catálogo en la portada. */
export const catalogLogoName = (shortName: string) => `${shortName}${SUFFIX}`;
/** Un logotipo del catálogo se puede sustituir al cambiar de universidad. */
export const isCatalogLogo = (logo: LocalLogo | null) =>
  logo !== null && logo.name.endsWith(SUFFIX);
/** Carga el logotipo incluido con la misma validación que uno subido. */
export async function catalogLogo(
  id: InstitutionId,
  shortName: string,
): Promise<LocalLogo | null> {
  if (id === "custom") return null;
  const response = await fetch(LOGOS[id]);
  if (!response.ok) throw new Error("No se ha podido cargar el logotipo.");
  const blob = await response.blob();
  return readLogo(
    new File([blob], catalogLogoName(shortName), { type: "image/png" }),
  );
}
