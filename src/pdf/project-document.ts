import { resolveStyle } from "../templates/style.js";
import type { Project } from "../domain/project.js";
import type { AcademicDocument } from "../domain/document.js";
export function asAcademicDocument(project: Project): AcademicDocument {
  const style = resolveStyle(project.presentation);
  return {
    schemaVersion: 1,
    scholarly: project.scholarly,
    id: project.id,
    metadata: {
      title: project.title,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      demonstration: false,
    },
    institution: { id: project.institutionId, name: project.cover.institution },
    cover: {
      school: project.cover.school,
      degree: project.cover.degree,
      subtitle: project.cover.subtitle,
      authors: project.cover.author ? [project.cover.author] : [],
      tutor: project.cover.tutor,
      date: project.cover.date,
      logo: project.cover.logo,
      ...(project.cover.logoSize ? { logoSize: project.cover.logoSize } : {}),
      details: {
        subject: project.cover.subject,
        studentId: project.cover.studentId,
        group: project.cover.group,
        academicYear: project.cover.academicYear,
      },
    },
    presentation: {
      templateId: project.presentation.templateId,
      style,
      coverId: project.presentation.coverId,
      accent: style.titleColor,
      bodySizePt: style.bodySizePt,
      marginsMm: [
        style.marginTopMm,
        style.marginRightMm,
        style.marginBottomMm,
        style.marginLeftMm,
      ],
    },
    blocks: [{ id: "body", type: "richText", content: project.content }],
    resources: [],
    references: [],
  };
}
