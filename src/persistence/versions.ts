import type { Project } from "../domain/project.js";
import { plainText } from "../domain/project.js";
/** Copia automática de un documento en un momento dado. */
export interface ProjectVersion {
  key?: number;
  projectId: string;
  savedAt: string;
  /** auto: copia periódica; restore: estado justo antes de restaurar otra. */
  reason: "auto" | "restore";
  title: string;
  words: number;
  project: Project;
}
/** Minutos mínimos entre dos copias automáticas. */
export const VERSION_INTERVAL_MINUTES = 10;
const RECENT = 12;
const DAYS = 30;
const MAX = 40;
export const countWords = (project: Project) =>
  plainText(project.content).split(/\s+/).filter(Boolean).length;
/** Lo que define el contenido; la revisión y las fechas no cuentan. */
export const fingerprint = (project: Project) =>
  JSON.stringify({
    ...project,
    revision: 0,
    updatedAt: "",
    createdAt: "",
    deletedAt: null,
  });
export function shouldSnapshot(
  last: ProjectVersion | undefined,
  project: Project,
  now = Date.now(),
): boolean {
  if (!last) return true;
  if (now - Date.parse(last.savedAt) < VERSION_INTERVAL_MINUTES * 60_000)
    return false;
  return fingerprint(last.project) !== fingerprint(project);
}
/**
 * Qué copias se borran: se guardan las más recientes y, de las demás, la
 * última de cada día durante un mes, con un máximo total.
 */
export function versionsToPrune(
  versions: ProjectVersion[],
  now = Date.now(),
): number[] {
  const sorted = [...versions].sort((a, b) =>
    b.savedAt.localeCompare(a.savedAt),
  );
  const keep = new Set<ProjectVersion>(sorted.slice(0, RECENT));
  const days = new Set<string>();
  for (const v of sorted.slice(RECENT)) {
    const day = v.savedAt.slice(0, 10);
    if (now - Date.parse(v.savedAt) > DAYS * 86_400_000) continue;
    if (!days.has(day)) {
      days.add(day);
      keep.add(v);
    }
  }
  const kept = sorted.filter((v) => keep.has(v)).slice(0, MAX);
  return sorted
    .filter((v) => !kept.includes(v))
    .map((v) => v.key!)
    .filter((k) => k !== undefined);
}
