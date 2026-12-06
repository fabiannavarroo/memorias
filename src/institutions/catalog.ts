/** Catálogo nominal. No contiene logotipos ni declara formatos oficiales. */
export const UNIVERSITIES = [
  {
    id: "uc3m",
    shortName: "UC3M",
    name: "Universidad Carlos III de Madrid",
    website: "https://www.uc3m.es/inicio",
  },
  {
    id: "upm",
    shortName: "UPM",
    name: "Universidad Politécnica de Madrid",
    website: "https://www.upm.es/",
  },
  {
    id: "ucm",
    shortName: "UCM",
    name: "Universidad Complutense de Madrid",
    website: "https://www.ucm.es/",
  },
  {
    id: "uam",
    shortName: "UAM",
    name: "Universidad Autónoma de Madrid",
    website: "https://www.uam.es/",
  },
  {
    id: "urjc",
    shortName: "URJC",
    name: "Universidad Rey Juan Carlos",
    website: "https://www.urjc.es/",
  },
  {
    id: "uah",
    shortName: "UAH",
    name: "Universidad de Alcalá",
    website: "https://www.uah.es/",
  },
] as const;
export type InstitutionId = (typeof UNIVERSITIES)[number]["id"] | "custom";
export function isInstitutionId(id: unknown): id is InstitutionId {
  return id === "custom" || UNIVERSITIES.some((u) => u.id === id);
}
export function institutionName(id: InstitutionId): string {
  return UNIVERSITIES.find((u) => u.id === id)?.name ?? "";
}
