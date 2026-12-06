import type { KeyboardEvent } from "react";
/** Cierra un menú <details> con Escape y devuelve el foco a su disparador. */
export function closeMenuOnEscape(e: KeyboardEvent<HTMLDetailsElement>) {
  if (e.key !== "Escape" || !e.currentTarget.open) return;
  e.preventDefault();
  e.stopPropagation();
  e.currentTarget.removeAttribute("open");
  e.currentTarget.querySelector("summary")?.focus();
}
/** Normaliza para buscar sin distinguir mayúsculas ni tildes. */
export const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("es");
