import { uploadPdf, deletePdf } from '~/server/storage/lesson-pdfs';
import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import type { ContentInput } from './course-content.dto';

export function createContent(tenantId: string, input: ContentInput) {
  const { courseId, moduleId, title } = input;
  return prismaDb.$transaction(async tx => {
    const course = await tx.course.findFirst({
      where: { id: courseId, tenantId, status: { not: 'ARCHIVED' } },
      select: { id: true },
    });
    if (!course) return false;
    if (moduleId === null) {
      const last = await tx.module.findFirst({
        where: { courseId }, orderBy: { position: 'desc' }, select: { position: true },
      });
      await tx.module.create({ data: { courseId, title, position: (last?.position ?? -1) + 1 } });
    } else {
      const parent = await tx.module.findFirst({
        where: { id: moduleId, courseId },
        select: { lessons: { orderBy: { position: 'desc' }, take: 1, select: { position: true } } },
      });
      if (!parent) return false;
      await tx.lesson.create({
        data: {
          moduleId, title, content: input.content, minutes: input.minutes, status: 'DRAFT',
          position: (parent.lessons[0]?.position ?? -1) + 1,
        },
      });
    }
    return true;
  }, { isolationLevel: 'Serializable' });
}

export function publishDraftLesson(tenantId: string, courseId: string, lessonId: string) {
  return prismaDb.lesson.updateMany({
    where: {
      id: lessonId, status: 'DRAFT',
      module: { course: { id: courseId, tenantId, status: { not: 'ARCHIVED' } } },
    },
    data: { status: 'PUBLISHED' },
  });
}

function editableLesson(tenantId: string, courseId: string, lessonId: string) {
  return {
    id: lessonId, status: { not: 'ARCHIVED' },
    module: { course: { id: courseId, tenantId, status: { not: 'ARCHIVED' } } },
  } as const;
}

export async function attachPdf(tenantId: string, courseId: string, lessonId: string, file: File) {
  const where = editableLesson(tenantId, courseId, lessonId);
  if (!await prismaDb.lesson.findFirst({ where, select: { id: true } })) return false;
  const storageKey = await uploadPdf(file);
  try {
    await prismaDb.lesson.update({
      where,
      data: { materials: { create: {
        kind: 'PDF', title: file.name.replace(/[\/\\\r\n]/g, '_'), storageKey, mimeType: 'application/pdf',
      } } },
    });
    return true;
  } catch (error) {
    await deletePdf(storageKey);
    throw error;
  }
}

export async function removePdf(tenantId: string, courseId: string, lessonId: string, materialId: string) {
  const where = {
    id: materialId, lesson: editableLesson(tenantId, courseId, lessonId),
    kind: 'PDF', storageKey: { startsWith: 'lesson-pdfs/' },
  } as const;
  const material = await prismaDb.material.findFirst({ where, select: { storageKey: true } });
  if (!material?.storageKey) return false;
  const result = await prismaDb.material.deleteMany({ where: { ...where, storageKey: material.storageKey } });
  if (result.count) await deletePdf(material.storageKey);
  return result.count > 0;
}

export function findDownload(materialId: string, userId: string) {
  return prismaDb.material.findFirst({
    where: {
      id: materialId, kind: 'PDF', storageKey: { startsWith: 'lesson-pdfs/' },
      lesson: { OR: [
        { module: { course: { tenant: { memberships: { some: { userId, role: 'ADMIN' } } } } } },
        { module: { course: { instructorId: userId, tenant: { memberships: { some: { userId, role: 'INSTRUCTOR' } } } } } },
        { status: 'PUBLISHED', module: { course: {
          status: 'PUBLISHED', tenant: { memberships: { some: { userId, role: 'STUDENT' } } },
          enrollments: { some: { studentId: userId, status: 'ACTIVE' } },
        } } },
      ] },
    },
    select: { title: true, storageKey: true },
  });
}
