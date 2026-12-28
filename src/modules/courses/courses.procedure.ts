import { courseMutationSchema } from '../academy/course-types';
import { TRPCError } from '@trpc/server';
import { adminProcedure, adminFormProcedure, protectedProcedure } from '~/server/api/trpc';
import {
  courseForm, academySchema, assignedSchema, assignmentSchema, courseIdSchema,
  detailsSchema, directorySchema, draftSchema, editCourseSchema, publishCourseSchema,
} from './courses.dto';
import {
  createDraft, getCourseDetails, getCourseDirectory, listAssignedCourses, publishDraft, updateAssignment, updateCourse,
} from './courses.service';

export const listProcedure = adminProcedure.output(directorySchema)
  .query(({ ctx }) => getCourseDirectory(ctx.tenantId));

export const detailsProcedure = adminProcedure.input(courseIdSchema).output(detailsSchema)
  .query(({ ctx, input }) => getCourseDetails(ctx.tenantId, input.courseId));

export const createProcedure = adminFormProcedure.input(courseForm.pipe(draftSchema)).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    if (!await createDraft(ctx.tenantId, input)) {
      throw new TRPCError({ code: 'BAD_REQUEST', message: 'Select an instructor from this academy.' });
    }
    return { success: true };
  });

export const updateProcedure = adminFormProcedure.input(courseForm.pipe(editCourseSchema)).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const result = await updateCourse(ctx.tenantId, ctx.account.id, input);
    if (!result) throw new TRPCError({ code: 'CONFLICT', message: 'This course is unavailable or archived.' });
    return { success: true };
  });

export const reassignProcedure = adminProcedure.input(assignmentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const result = await updateAssignment(ctx.tenantId, ctx.account.id, input);
    if (!result.count) {
      throw new TRPCError({ code: 'CONFLICT', message: 'The assignment changed or the instructor is unavailable. Check the course.' });
    }
    return { success: true };
  });

export const assignedProcedure = protectedProcedure.input(academySchema).output(assignedSchema)
  .query(async ({ ctx, input }) => {
    const { active } = await ctx.getAcademies(ctx.account.id);
    if (ctx.account.platformRole || active?.role !== 'INSTRUCTOR' || active.tenant.id !== input.tenantId) {
      throw new TRPCError({ code: 'FORBIDDEN' });
    }
    return listAssignedCourses(input.tenantId, ctx.account.id);
  });

export const publishProcedure = protectedProcedure.input(publishCourseSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const { active } = await ctx.getAcademies(ctx.account.id);
    if (ctx.account.platformRole || active?.tenant.id !== input.tenantId ||
        (active.role !== 'ADMIN' && active.role !== 'INSTRUCTOR')) {
      throw new TRPCError({ code: 'FORBIDDEN', message: 'Access denied.' });
    }
    const result = await publishDraft(active.tenant.id, ctx.account.id, active.role, input.courseId);
    if (!result.count) {
      throw new TRPCError({ code: 'CONFLICT', message: 'Check the assignment and publish at least one lesson before publishing this draft.' });
    }
    return { success: true };
  });
