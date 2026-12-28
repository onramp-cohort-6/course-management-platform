import { randomBytes } from 'node:crypto';
import { TRPCError } from '@trpc/server';
import { prismaDb } from 'prisma/prismaDb';
import { findAcademyMembership } from '~/server/auth/accounts';
import type { CourseDetails, LessonDetails } from './courses.dto';

type CourseOwner = { tenantId: string; instructorId: string };

export async function findTeachingAcademy(userId: string, slug: string) {
  const membership = await findAcademyMembership(userId, slug);
  return membership?.role === 'INSTRUCTOR' ? membership.tenant : null;
}

export async function listTeachingCourses(owner: CourseOwner) {
  const courses = await prismaDb.course.findMany({
    where: owner,
    orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      title: true,
      status: true,
      modules: { select: { _count: { select: { lessons: true } } } },
    },
  });
  return courses.map(({ modules, ...course }) => ({
    ...course,
    moduleCount: modules.length,
    lessonCount: modules.reduce((count, module) => count + module._count.lessons, 0),
  }));
}

export function getTeachingCourse(owner: CourseOwner, id: string) {
  return prismaDb.course.findUniqueOrThrow({
    where: { id, ...owner },
    select: {
      id: true,
      title: true,
      description: true,
      courseCode: true,
      status: true,
      modules: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          title: true,
          lessons: {
            orderBy: { position: 'asc' },
            select: { id: true, title: true, content: true, minutes: true },
          },
        },
      },
    },
  });
}

export function createTeachingCourse(owner: CourseOwner, details: CourseDetails) {
  return prismaDb.course.create({
    data: { ...owner, ...details, courseCode: randomBytes(6).toString('hex').toUpperCase() },
    select: { id: true },
  });
}

export async function saveTeachingCourse(owner: CourseOwner, id: string, details: CourseDetails, publish: boolean) {
  await prismaDb.$transaction(async (transaction) => {
    const course = await transaction.course.update({
      where: { id, ...owner },
      data: details,
      select: { status: true },
    });
    if (!publish || course.status === 'PUBLISHED') return;
    if (course.status === 'ARCHIVED') {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Archived courses cannot be published.' });
    }
    const lesson = await transaction.lesson.findFirst({
      where: { module: { courseId: id }, status: { not: 'ARCHIVED' } },
      select: { id: true },
    });
    if (!lesson) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Add at least one lesson before publishing.' });
    }
    await transaction.lesson.updateMany({
      where: { module: { courseId: id }, status: 'DRAFT' },
      data: { status: 'PUBLISHED' },
    });
    await transaction.course.update({ where: { id }, data: { status: 'PUBLISHED' } });
  });
}

export async function addTeachingModule(owner: CourseOwner, courseId: string, title: string) {
  await prismaDb.$transaction(async (transaction) => {
    // Lock the course before assigning a position so simultaneous edits append in order.
    await transaction.course.update({
      where: { id: courseId, ...owner },
      data: { updatedAt: new Date() },
      select: { id: true },
    });
    const last = await transaction.module.findFirst({
      where: { courseId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    await transaction.module.create({ data: { courseId, title, position: (last?.position ?? 0) + 1 } });
  });
}

export async function addTeachingLesson(owner: CourseOwner, courseId: string, { moduleId, title, body, minutes }: LessonDetails) {
  await prismaDb.$transaction(async (transaction) => {
    const course = await transaction.course.update({
      where: { id: courseId, ...owner },
      data: { updatedAt: new Date() },
      select: { status: true },
    });
    await transaction.module.findUniqueOrThrow({ where: { id: moduleId, courseId }, select: { id: true } });
    const last = await transaction.lesson.findFirst({
      where: { moduleId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });
    await transaction.lesson.create({
      data: {
        moduleId, title, content: body, minutes, position: (last?.position ?? 0) + 1,
        status: course.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
      },
    });
  });
}
