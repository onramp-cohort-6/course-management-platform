import { Prisma } from '@prisma/client';
import { InvalidPdf } from '~/server/storage/lesson-pdfs';
import { courseMutationSchema } from '../academy/course-types';
import { TRPCError } from '@trpc/server';
import { adminProcedure, adminFormProcedure } from '~/server/api/trpc';
import { deleteContentSchema, editContentSchema, moveContentSchema, pdfFormSchema, attachmentSchema, contentInputSchema, publishLessonSchema } from './course-content.dto';
import { deleteContent, editContent, moveContent, attachPdf, removePdf, createContent, publishDraftLesson } from './course-content.service';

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

export const editProcedure = adminProcedure.input(editContentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const { count } = await editContent(ctx.tenantId, input);
    if (!count) throw new TRPCError({ code: 'CONFLICT', message: 'This content is no longer available to edit.' });
    return { success: true };
  });

export const moveProcedure = adminProcedure.input(moveContentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    try {
      if (await moveContent(ctx.tenantId, input)) return { success: true };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')) throw error;
    }
    throw new TRPCError({ code: 'CONFLICT', message: 'The outline changed. Check the refreshed order and try again.' });
  });

export const deleteProcedure = adminProcedure.input(deleteContentSchema).output(courseMutationSchema)
  .mutation(async ({ ctx, input }) => {
    const error = await deleteContent(ctx.tenantId, input);
    if (error) throw new TRPCError({ code: 'CONFLICT', message: error });
    return { success: true };
  });
