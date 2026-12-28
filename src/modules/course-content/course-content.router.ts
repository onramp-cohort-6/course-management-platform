import { createTRPCRouter } from '~/server/api/trpc';
import { attachPdfProcedure, removePdfProcedure, addProcedure, publishLessonProcedure } from './course-content.procedure';

export const courseContentRouter = createTRPCRouter({
  add: addProcedure,
  attachPdf: attachPdfProcedure,
  removePdf: removePdfProcedure,
  publishLesson: publishLessonProcedure,
});
