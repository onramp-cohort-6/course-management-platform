import { uploadPdf, deletePdf } from '~/server/storage/lesson-pdfs';
import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import type { ContentInput, DeleteContentInput, EditContentInput, MoveContentInput } from './course-content.dto';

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

export function editContent(tenantId: string, input: EditContentInput) {
  const { courseId, moduleId, title } = input;
  if (input.kind === 'module') {
    return prismaDb.module.updateMany({
      where: { id: moduleId, courseId, course: { tenantId, status: { not: 'ARCHIVED' } } },
      data: { title },
    });
  }
  return prismaDb.lesson.updateMany({
    where: { ...editableLesson(tenantId, courseId, input.lessonId), moduleId },
    data: { title, minutes: input.minutes, content: input.content },
  });
}

export function moveContent(tenantId: string, input: MoveContentInput) {
  const { courseId, itemId, from, to, index } = input;
  return prismaDb.$transaction(async tx => {
    const course = await tx.course.findFirst({
      where: { id: courseId, tenantId, status: { not: 'ARCHIVED' } },
      select: { id: true },
    });
    if (!course) return false;

    async function siblings(parent: string | null, expected?: string[]) {
      const rows = parent === null
        ? await tx.module.findMany({ where: { courseId }, orderBy: { position: 'asc' }, select: { id: true, position: true } })
        : (await tx.module.findFirst({
            where: { id: parent, courseId },
            select: { lessons: { orderBy: { position: 'asc' }, select: { id: true, position: true, status: true } } },
          }))?.lessons;
      if (!rows || rows.length !== expected?.length || rows.some((row, i) => row.id !== expected[i])) return null;
      return rows;
    }

    const source = await siblings(from, input.sourceOrder);
    const destination = from === to ? source : await siblings(to, input.destinationOrder);
    const item = source?.find(row => row.id === itemId);
    if (!source || !destination || !item || ('status' in item && item.status === 'ARCHIVED')) return false;

    const order = source.map(row => row.id).filter(id => id !== itemId);
    const target = from === to ? order : destination.map(row => row.id);
    if (index > target.length) return false;
    target.splice(index, 0, itemId);

    // Move existing positions out of the final range before writing the new order.
    // Both parent/position pairs are unique, even during a swap.
    const offset = Math.max(source.length, destination.length, ...source.map(r => r.position),
      ...destination.map(r => r.position)) + 2;
    if (from === null) {
      await tx.module.updateMany({ where: { courseId }, data: { position: { increment: offset } } });
      for (const [position, id] of order.entries()) {
        await tx.module.update({ where: { id }, data: { position } });
      }
    } else if (to !== null) {
      await tx.lesson.updateMany({ where: { moduleId: { in: [from, to] } }, data: { position: { increment: offset } } });
      const lists = new Map([[from, order], [to, target]]);
      for (const [moduleId, ids] of lists) {
        for (const [position, id] of ids.entries()) {
          await tx.lesson.update({ where: { id }, data: { moduleId, position } });
        }
      }
    }
    return true;
  }, { isolationLevel: 'Serializable' });
}

export async function deleteContent(tenantId: string, { courseId, moduleId, target }: DeleteContentInput) {
  const result = await prismaDb.$transaction(async tx => {
    // Lock parents before reading their children. FK inserts (including progress)
    // must finish before our checks or wait until this transaction ends.
    const [course] = await tx.$queryRaw<{ status: string }[]>`
      SELECT status FROM "Course" WHERE id = ${courseId} AND "tenantId" = ${tenantId} FOR UPDATE
    `;
    if (!course || course.status === 'ARCHIVED') return { error: 'This course is unavailable or archived.' };
    const [parent] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Module" WHERE id = ${moduleId} AND "courseId" = ${courseId} FOR UPDATE
    `;
    if (!parent) return { error: 'This module is no longer available.' };

    const lessons = await tx.$queryRaw<{ id: string; status: string }[]>`
      SELECT id, status FROM "Lesson" WHERE "moduleId" = ${moduleId} ORDER BY id FOR UPDATE
    `;
    const affected = target.kind === 'lesson' ? lessons.filter(row => row.id === target.lessonId) : lessons;
    const expected = new Set(target.kind === 'lesson' ? [target.lessonId] : target.lessonIds);
    if (affected.length !== expected.size || affected.some(row => !expected.has(row.id))) {
      return { error: 'The module changed. Review its lessons and try again.' };
    }
    if (affected.some(row => row.status === 'ARCHIVED')) {
      return { error: 'Archived lessons cannot be deleted.' };
    }

    const ids = affected.map(row => row.id);
    const progress = await tx.lessonProgress.findFirst({ where: { lessonId: { in: ids } }, select: { lessonId: true } });
    if (progress) return { error: 'Student progress has been recorded. Deletion is blocked to preserve it.' };
    if (course.status === 'PUBLISHED' && affected.some(row => row.status === 'PUBLISHED')) {
      const remaining = await tx.lesson.findFirst({
        where: { module: { courseId }, status: 'PUBLISHED', id: { notIn: ids } }, select: { id: true },
      });
      if (!remaining) return { error: 'Publish another lesson first. A published course needs at least one published lesson.' };
    }

    const files = await tx.material.findMany({
      where: { lessonId: { in: ids }, kind: 'PDF', storageKey: { startsWith: 'lesson-pdfs/' } },
      select: { storageKey: true },
    });
    if (target.kind === 'lesson') await tx.lesson.delete({ where: { id: target.lessonId } });
    else await tx.module.delete({ where: { id: moduleId } });
    return { files };
  }, { isolationLevel: 'ReadCommitted' });

  if (result.error) return result.error;
  // Never remove files before the database deletion commits.
  for (const file of result.files ?? []) {
    if (file.storageKey) await deletePdf(file.storageKey);
  }
  return null;
}
