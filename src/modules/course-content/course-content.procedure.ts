import { InvalidPdf } from '~/server/storage/lesson-pdfs';
import { courseMutationSchema } from '../academy/course-types';
import { TRPCError } from '@trpc/server';
import { adminProcedure, adminFormProcedure } from '~/server/api/trpc';
import { pdfFormSchema, attachmentSchema, contentInputSchema, publishLessonSchema } from './course-content.dto';
import { attachPdf, removePdf, createContent, publishDraftLesson } from './course-content.service';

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

export const attachPdfProcedure = adminFormProcedure.input(pdfFormSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    try {
      const success = await attachPdf(ctx.tenantId, input.courseId, input.lessonId, input.file);
      if (!success) throw new TRPCError({ code: 'NOT_FOUND', message: 'Lesson unavailable.' });
      return { success };
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      if (error instanceof InvalidPdf) throw new TRPCError({ code: 'BAD_REQUEST', message: error.message });
      throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not upload the PDF. Check file storage and try again.', cause: error });
    }
  });

export const removePdfProcedure = adminProcedure.input(attachmentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const success = await removePdf(ctx.tenantId, input.courseId, input.lessonId, input.materialId);
    if (!success) throw new TRPCError({ code: 'NOT_FOUND', message: 'Attachment unavailable.' });
    return { success };
  });
