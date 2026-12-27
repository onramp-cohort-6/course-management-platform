import { courseMutationSchema } from '../academy/course-types';
import { TRPCError } from '@trpc/server';
import { adminProcedure } from '~/server/api/trpc';
import { contentInputSchema, publishLessonSchema } from './course-content.dto';
import { createContent, publishDraftLesson } from './course-content.service';

export const addProcedure = adminProcedure.input(contentInputSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    if (!await createContent(ctx.tenantId, input)) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'This course or module is unavailable.' });
    }
    return { success: true };
  });

export const publishLessonProcedure = adminProcedure.input(publishLessonSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const result = await publishDraftLesson(ctx.tenantId, input.courseId, input.lessonId);
    if (!result.count) throw new TRPCError({ code: 'CONFLICT', message: 'This lesson is no longer available to publish.' });
    return { success: true };
  });
