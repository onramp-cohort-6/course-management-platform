import { Prisma } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { createTRPCRouter, protectedProcedure } from '~/server/api/trpc';
import { addLessonSchema, addModuleSchema, courseDetailsSchema, courseIdSchema, saveCourseSchema, teachingAcademySchema, publishLessonSchema } from './instructor-courses.dto';
import { addTeachingLesson, addTeachingModule, createTeachingCourse, findTeachingAcademy, getTeachingCourse, listTeachingCourses, saveTeachingCourse, publishTeachingLesson } from './instructor-courses.service';

const instructorProcedure = protectedProcedure.input(teachingAcademySchema).use(async ({ ctx, input, next }) => {
  const academy = await findTeachingAcademy(ctx.account.id, input.academy);
  if (!academy) throw new TRPCError({ code: 'FORBIDDEN', message: 'You need Instructor access to this academy.' });

  const result = await next({ ctx: { owner: { tenantId: academy.id, instructorId: ctx.account.id } } });
  if (!result.ok && result.error.cause instanceof Prisma.PrismaClientKnownRequestError && result.error.cause.code === 'P2025') {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'The course or module is unavailable.' });
  }
  return result;
});

export const instructorCoursesRouter = createTRPCRouter({
  list: instructorProcedure.query(({ ctx }) => listTeachingCourses(ctx.owner)),
  byId: instructorProcedure.input(courseIdSchema).query(({ ctx, input }) => getTeachingCourse(ctx.owner, input.courseId)),
  create: instructorProcedure.input(courseDetailsSchema).mutation(({ ctx, input: { title, description } }) =>
    createTeachingCourse(ctx.owner, { title, description })),
  save: instructorProcedure.input(saveCourseSchema).mutation(({ ctx, input: { courseId, title, description, publish } }) =>
    saveTeachingCourse(ctx.owner, courseId, { title, description }, publish)),
  addModule: instructorProcedure.input(addModuleSchema).mutation(({ ctx, input }) =>
    addTeachingModule(ctx.owner, input.courseId, input.title)),
  publishLesson: instructorProcedure.input(publishLessonSchema).mutation(({ ctx, input }) =>
    publishTeachingLesson(ctx.owner, input.courseId, input.lessonId)),
  addLesson: instructorProcedure.input(addLessonSchema).mutation(({ ctx, input: { courseId, moduleId, title, body, minutes } }) =>
    addTeachingLesson(ctx.owner, courseId, { moduleId, title, body, minutes })),
});
