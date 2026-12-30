import { prismaDb } from 'prisma/prismaDb';
import type { Progress } from './learning.dto';

export class CourseUnavailableError extends Error {}
export class EnrollmentCancelledError extends Error {}

const publishedLessons = {
  where: { status: 'PUBLISHED' },
  orderBy: { position: 'asc' },
} as const;

const outline = {
  id: true,
  title: true,
  description: true,
  category: true,
  courseCode: true,
  instructor: { select: { fullName: true } },
  modules: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      title: true,
      lessons: {
        ...publishedLessons,
        select: { id: true, title: true, minutes: true },
      },
    },
  },
} as const;

export function getProgress(lessonIds: string[], completed: ReadonlySet<string>): Progress {
  const total = lessonIds.length;
  const count = lessonIds.filter((id) => completed.has(id)).length;
  return { count, total, percent: total ? Math.floor((count * 100) / total) : 0 };
}

/** A course the student may open: same academy, published, and actively enrolled. */
function enrolledCourseWhere(tenantId: string, studentId: string) {
  return {
    tenantId,
    status: 'PUBLISHED',
    enrollments: { some: { studentId, status: 'ACTIVE' } },
  } as const;
}

async function completedLessonIds(studentId: string, lessonIds: string[]) {
  if (!lessonIds.length) return new Set<string>();
  const rows = await prismaDb.lessonProgress.findMany({
    where: { studentId, lessonId: { in: lessonIds } },
    select: { lessonId: true },
  });
  return new Set(rows.map((row) => row.lessonId));
}

export async function listLibrary(tenantId: string, studentId: string) {
  const courses = await prismaDb.course.findMany({
    where: enrolledCourseWhere(tenantId, studentId),
    orderBy: { title: 'asc' },
    select: outline,
  });
  const allLessonIds = courses.flatMap((course) => course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id)));
  const completed = await completedLessonIds(studentId, allLessonIds);

  return courses.map((course) => {
    const lessons = course.modules.flatMap((module) => module.lessons);
    const next = lessons.find((lesson) => !completed.has(lesson.id));
    return {
      id: course.id,
      title: course.title,
      category: course.category,
      instructorName: course.instructor?.fullName ?? null,
      progress: getProgress(lessons.map((lesson) => lesson.id), completed),
      next: next ? { id: next.id, title: next.title, minutes: next.minutes } : null,
    };
  });
}

export async function joinCourse(tenantId: string, studentId: string, code: string) {
  const course = await prismaDb.course.findUnique({
    where: { tenantId_courseCode: { tenantId, courseCode: code } },
    select: { id: true, status: true },
  });
  if (!course || course.status !== 'PUBLISHED') throw new CourseUnavailableError();

  // A code can create an enrollment. Only the admin roster can reactivate one.
  const scope = { studentId, courseId: course.id };
  const created = await prismaDb.enrollment.createMany({ data: [scope], skipDuplicates: true });
  if (created.count) return { courseId: course.id, alreadyEnrolled: false };

  const existing = await prismaDb.enrollment.findUnique({
    where: { studentId_courseId: scope },
    select: { status: true },
  });
  if (existing?.status === 'CANCELLED') throw new EnrollmentCancelledError();
  if (existing?.status !== 'ACTIVE') throw new CourseUnavailableError();
  return { courseId: course.id, alreadyEnrolled: true };
}

export async function getCourse(tenantId: string, studentId: string, courseId: string) {
  const course = await prismaDb.course.findFirst({
    where: { id: courseId, ...enrolledCourseWhere(tenantId, studentId) },
    select: {
      ...outline,
      modules: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          title: true,
          lessons: {
            ...publishedLessons,
            select: {
              id: true, title: true, minutes: true, content: true,
              materials: { orderBy: { createdAt: 'asc' }, select: { id: true, title: true, kind: true, textContent: true } },
            },
          },
        },
      },
    },
  });
  if (!course) return null;

  const lessonIds = course.modules.flatMap((module) => module.lessons.map((lesson) => lesson.id));
  const completed = await completedLessonIds(studentId, lessonIds);
  return {
    id: course.id,
    title: course.title,
    description: course.description,
    instructorName: course.instructor?.fullName ?? null,
    progress: getProgress(lessonIds, completed),
    completedLessonIds: [...completed],
    modules: course.modules.map((module) => ({
      ...module,
      progress: getProgress(module.lessons.map((lesson) => lesson.id), completed),
    })),
  };
}

export async function completeLesson(tenantId: string, studentId: string, lessonId: string) {
  const lesson = await prismaDb.lesson.findFirst({
    where: { id: lessonId, status: 'PUBLISHED', module: { course: enrolledCourseWhere(tenantId, studentId) } },
    select: { id: true },
  });
  if (!lesson) throw new CourseUnavailableError();

  await prismaDb.lessonProgress.upsert({
    where: { studentId_lessonId: { studentId, lessonId } },
    update: {},
    create: { studentId, lessonId },
  });
}
