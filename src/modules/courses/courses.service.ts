import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import { randomBytes } from 'node:crypto';
import type { DraftInput, AssignmentInput } from './courses.dto';

async function listInstructors(tenantId: string) {
  const instructors = await prismaDb.academyMembership.findMany({
    where: { tenantId, role: 'INSTRUCTOR' },
    orderBy: { user: { fullName: 'asc' } },
    select: { user: { select: { id: true, fullName: true, email: true } } },
  });
  return instructors.map(member => member.user);
}

export async function getCourseDirectory(tenantId: string) {
  const [instructors, courses] = await Promise.all([
    listInstructors(tenantId),
    prismaDb.course.findMany({
      where: { tenantId },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      select: {
        id: true, title: true, status: true, instructorId: true,
        instructor: { select: { fullName: true, email: true } },
      },
    }),
  ]);
  return { instructors, courses };
}

export async function getCourseDetails(tenantId: string, courseId: string) {
  const course = await prismaDb.course.findFirst({
    where: { id: courseId, tenantId },
    select: {
      title: true, status: true, instructorId: true, courseCode: true,
      modules: {
        orderBy: { position: 'asc' },
        select: {
          id: true, title: true,
          lessons: {
            orderBy: { position: 'asc' },
            select: { id: true, title: true, minutes: true, content: true, status: true },
          },
        },
      },
    },
  });
  if (!course) return null;

  const published = course.status === 'PUBLISHED';
  const instructors = await listInstructors(tenantId);
  const ready = Boolean(course.instructorId) && course.modules.some(module =>
    module.lessons.some(lesson => lesson.status === 'PUBLISHED'));
  return { course, published, ready, instructors };
}

export async function createDraft(tenantId: string, input: DraftInput) {
  const instructor = await prismaDb.academyMembership.findFirst({
    where: { tenantId, userId: input.instructorId, role: 'INSTRUCTOR' },
    select: { userId: true },
  });
  if (!instructor) return false;
  await prismaDb.course.create({
    data: {
      tenantId, title: input.title, instructorId: input.instructorId, status: 'DRAFT',
      courseCode: randomBytes(6).toString('hex').toUpperCase(),
    },
  });
  return true;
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
