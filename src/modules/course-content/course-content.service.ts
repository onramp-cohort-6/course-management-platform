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
