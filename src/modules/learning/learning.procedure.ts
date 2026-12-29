import { TRPCError } from '@trpc/server';
import { studentProcedure } from '~/server/api/trpc';
import { completeLessonInputSchema, courseInputSchema, joinCourseInputSchema } from './learning.dto';
import { completeLesson, CourseUnavailableError, EnrollmentCancelledError, getCourse, joinCourse, listLibrary } from './learning.service';

const unavailable = () => new TRPCError({
  code: 'NOT_FOUND',
  message: 'We couldn’t find an available course with that code in this academy.',
});

export const libraryProcedure = studentProcedure
  .query(({ ctx }) => listLibrary(ctx.tenantId, ctx.account.id));

export const joinCourseProcedure = studentProcedure
  .input(joinCourseInputSchema)
  .mutation(async ({ ctx, input }) => {
    try {
      return await joinCourse(ctx.tenantId, ctx.account.id, input.code);
    } catch (error) {
      if (error instanceof EnrollmentCancelledError) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Your enrollment was cancelled. Contact an academy admin to restore access.',
        });
      }
      if (error instanceof CourseUnavailableError) throw unavailable();
      throw error;
    }
  });

export const courseProcedure = studentProcedure
  .input(courseInputSchema)
  .query(({ ctx, input }) => getCourse(ctx.tenantId, ctx.account.id, input.courseId));

export const completeLessonProcedure = studentProcedure
  .input(completeLessonInputSchema)
  .mutation(async ({ ctx, input }) => {
    try {
      await completeLesson(ctx.tenantId, ctx.account.id, input.lessonId);
    } catch (error) {
      if (error instanceof CourseUnavailableError) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'This lesson is unavailable.' });
      }
      throw error;
    }
  });
