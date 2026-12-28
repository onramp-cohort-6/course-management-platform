import 'server-only';
import { TRPCError } from '@trpc/server';
import { uploadImage, removeImage, InvalidAcademyLogoError } from '~/server/storage/academy-logos';
import { prismaDb } from 'prisma/prismaDb';
import { randomBytes } from 'node:crypto';
import { listAvailableStudents } from '../enrollments/enrollments.service';
import type { DraftInput, EditCourseInput, AssignmentInput, CourseRow } from './courses.dto';

async function listInstructors(tenantId: string) {
  const instructors = await prismaDb.academyMembership.findMany({
    where: { tenantId, role: 'INSTRUCTOR' },
    orderBy: { user: { fullName: 'asc' } },
    select: { user: { select: { id: true, fullName: true, email: true } } },
  });
  return instructors.map(member => member.user);
}

export function getCourseCompletions(tenantId: string) {
  // Progress is unique per student and lesson. Only return aggregate counts to the app.
  return prismaDb.$queryRaw<{ courseId: string; completed: number }[]>`
    WITH lessons AS (
      SELECT m."courseId", l.id, count(*) OVER (PARTITION BY m."courseId") AS total
      FROM "Course" c
      JOIN "Module" m ON m."courseId" = c.id
      JOIN "Lesson" l ON l."moduleId" = m.id
      WHERE c."tenantId" = ${tenantId} AND l.status = 'PUBLISHED'
    )
    SELECT "courseId", count(*)::int AS completed FROM (
      SELECT l."courseId", p."studentId"
      FROM lessons l
      JOIN "LessonProgress" p ON p."lessonId" = l.id
      JOIN "Enrollment" e ON e."courseId" = l."courseId" AND e."studentId" = p."studentId"
      WHERE e.status = 'ACTIVE'
      GROUP BY l."courseId", p."studentId", l.total
      HAVING count(*) = l.total
    ) finished GROUP BY "courseId"
  `;
}

export async function getCourseDirectory(tenantId: string) {
  const [instructors, courses, completions] = await Promise.all([
    listInstructors(tenantId),
    prismaDb.course.findMany({
      where: { tenantId },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      select: {
        id: true, title: true, status: true, instructorId: true, coverFile: true,
        instructor: { select: { fullName: true, email: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    }),
    getCourseCompletions(tenantId),
  ]);
  const completed = new Map(completions.map(row => [row.courseId, row.completed]));
  const rows: CourseRow[] = courses.map(({ _count, ...course }) => ({
    ...course, enrolled: _count.enrollments, completed: completed.get(course.id) ?? 0,
  }));
  return { instructors, courses: rows };
}

export async function getCourseDetails(tenantId: string, courseId: string) {
  const course = await prismaDb.course.findFirst({
    where: { id: courseId, tenantId },
    select: {
      title: true, category: true, description: true, coverFile: true, status: true, instructorId: true, courseCode: true,
      modules: {
        orderBy: { position: 'asc' },
        select: {
          id: true, title: true,
          lessons: {
            orderBy: { position: 'asc' },
            select: { id: true, title: true, minutes: true, content: true, status: true,
              _count: { select: { progress: true, materials: true } },
              materials: {
                where: { kind: 'PDF', storageKey: { startsWith: 'lesson-pdfs/' } },
                orderBy: { createdAt: 'asc' }, select: { id: true, title: true },
              },
            },
          },
        },
      },
      enrollments: {
        orderBy: [{ student: { fullName: 'asc' } }, { studentId: 'asc' }],
        select: { status: true, student: { select: { id: true, fullName: true, email: true } } },
      },
    },
  });
  if (!course) return null;

  const published = course.status === 'PUBLISHED';
  const lessonIds = course.modules.flatMap(module =>
    module.lessons.filter(lesson => lesson.status === 'PUBLISHED').map(lesson => lesson.id));
  const [instructors, available, progress] = await Promise.all([
    listInstructors(tenantId),
    published ? listAvailableStudents(tenantId, courseId) : [],
    lessonIds.length && course.enrollments.length ? prismaDb.lessonProgress.groupBy({
      by: ['studentId'], where: { lessonId: { in: lessonIds } }, _count: true,
    }) : [],
  ]);
  const ready = Boolean(course.instructorId) && lessonIds.length > 0;
  const completed = new Map(progress.map(row => [row.studentId, row._count]));
  const enrollments = course.enrollments.map(({ student, status }) => ({
    ...student, cancelled: status === 'CANCELLED',
    completedLessons: completed.get(student.id) ?? 0, totalLessons: lessonIds.length,
  }));
  return { course, published, ready, instructors, available, enrollments };
}

function courseFields({ title, category, description }: DraftInput | EditCourseInput) {
  return { title, category: category || null, description: description || null };
}

async function saveWithCover(input: DraftInput | EditCourseInput, save: (file?: string | null) => Promise<boolean>) {
  let uploaded;
  if (input.cover?.name) {
    try {
      uploaded = await uploadImage(input.cover, 'course-covers');
    } catch (error) {
      const invalid = error instanceof InvalidAcademyLogoError;
      throw new TRPCError({
        code: invalid ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR',
        message: invalid ? error.message.replace('logo', 'cover') : 'Could not upload the cover. Check file storage.',
        cause: error,
      });
    }
  }
  let saved = false;
  try {
    saved = await save(uploaded?.filename ?? (input.removeCover ? null : undefined));
    return saved;
  } finally {
    if (!saved && uploaded) await removeImage(uploaded.key);
  }
}

export async function updateCourse(tenantId: string, userId: string, input: EditCourseInput) {
  const where = {
    id: input.courseId, tenantId, status: { not: 'ARCHIVED' as const },
    tenant: { memberships: { some: { userId, role: 'ADMIN' as const } } },
  };
  const old = await prismaDb.course.findFirst({ where, select: { coverFile: true } });
  if (!old) return false;
  const changed = !!(input.cover?.name || input.removeCover);
  const saved = await saveWithCover(input, async coverFile => {
    const result = await prismaDb.course.updateMany({
      where: { ...where, coverFile: changed ? old.coverFile : undefined },
      data: { ...courseFields(input), coverFile },
    });
    return result.count === 1;
  });
  if (saved && changed && old.coverFile) await removeImage('course-covers/' + old.coverFile);
  return saved;
}

export async function createDraft(tenantId: string, input: DraftInput) {
  const instructor = await prismaDb.academyMembership.findFirst({
    where: { tenantId, userId: input.instructorId, role: 'INSTRUCTOR' },
    select: { userId: true },
  });
  if (!instructor) return false;
  return saveWithCover(input, async coverFile => {
    await prismaDb.course.create({
      data: {
        tenantId, ...courseFields(input), coverFile, instructorId: input.instructorId, status: 'DRAFT',
        courseCode: randomBytes(6).toString('hex').toUpperCase(),
      },
    });
    return true;
  });
}

export function updateAssignment(tenantId: string, userId: string, { courseId, currentId, nextId }: AssignmentInput) {
  return prismaDb.course.updateMany({
    where: {
      id: courseId, tenantId, instructorId: currentId,
      tenant: {
        AND: [
          { memberships: { some: { userId, role: 'ADMIN' } } },
          { memberships: { some: { userId: nextId, role: 'INSTRUCTOR' } } },
        ],
      },
    },
    data: { instructorId: nextId },
  });
}

export function publishDraft(tenantId: string, userId: string, role: 'ADMIN' | 'INSTRUCTOR', courseId: string) {
  return prismaDb.course.updateMany({
    where: {
      id: courseId, tenantId, status: 'DRAFT',
      instructorId: role === 'INSTRUCTOR' ? userId : { not: null },
      tenant: { memberships: { some: { userId, role } } },
      instructor: { memberships: { some: { tenantId, role: 'INSTRUCTOR' } } },
      modules: { some: { lessons: { some: { status: 'PUBLISHED' } } } },
    },
    data: { status: 'PUBLISHED' },
  });
}

export async function listAssignedCourses(tenantId: string, instructorId: string) {
  const courses = await prismaDb.course.findMany({
    where: { tenantId, instructorId },
    orderBy: { title: 'asc' },
    select: {
      id: true, title: true, status: true, courseCode: true,
      modules: { where: { lessons: { some: { status: 'PUBLISHED' } } }, select: { id: true }, take: 1 },
    },
  });
  return courses.map(({ modules, ...course }) => ({ ...course, ready: modules.length > 0 }));
}
