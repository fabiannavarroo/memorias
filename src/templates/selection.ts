import type { Project } from "../domain/project.js";
import {
  institutionName,
  type InstitutionId,
} from "../institutions/catalog.js";
import type { TemplateId, CoverId } from "./catalog.js";
export const withTemplate = (
  project: Project,
  templateId: TemplateId,
): Project => ({
  ...project,
  presentation: { ...project.presentation, templateId },
});
export const withCover = (project: Project, coverId: CoverId): Project => ({
  ...project,
  presentation: { ...project.presentation, coverId },
});
export const withInstitution = (
  project: Project,
  institutionId: InstitutionId,
): Project => ({
  ...project,
  institutionId,
  cover: {
    ...project.cover,
    institution:
      institutionId === "custom"
        ? project.cover.institution
        : institutionName(institutionId),
  },
});
