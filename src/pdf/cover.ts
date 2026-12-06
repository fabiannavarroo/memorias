import type { AcademicDocument } from "../domain/document.js";
const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] ?? c,
  );
export function renderCover(doc: AcademicDocument): string {
  const c = doc.cover;
  const details = c.details;
  const school = [c.school, c.degree, details?.subject]
    .filter((value): value is string => Boolean(value))
    .map(escape)
    .join("<br>");
  const minor = [
    details?.studentId
      ? `Identificador de estudiante: ${details.studentId}`
      : "",
    details?.group ? `Grupo: ${details.group}` : "",
    details?.academicYear ? `Curso académico: ${details.academicYear}` : "",
  ].filter(Boolean);
  return `<section class="cover document-cover cover-${doc.presentation.coverId ?? "clasica"}"><div class="cover-identity">${c.logo ? `<img class="cover-logo" src="${escape(c.logo.dataUrl)}" alt="Logotipo aportado por el usuario"${c.logoSize ? ` style="--logo-scale:${c.logoSize / 100}"` : ""}>` : ""}${doc.institution.name ? `<p class="cover-institution">${escape(doc.institution.name)}</p>` : ""}${school ? `<p class="cover-school">${school}</p>` : ""}</div><div class="project-cover-title"><h1>${escape(doc.metadata.title)}</h1>${c.subtitle ? `<p class="cover-subtitle">${escape(c.subtitle)}</p>` : ""}<span class="cover-rule"></span></div><div class="cover-people">${doc.cover.authors.map((a) => `<p>${escape(a)}</p>`).join("")}${c.tutor ? `<p class="cover-detail">Profesor o tutor: ${escape(c.tutor)}</p>` : ""}${minor.map((v) => `<p class="cover-detail">${escape(v)}</p>`).join("")}</div>${c.date ? `<p class="project-cover-date">${escape(c.date)}</p>` : ""}</section>`;
}
