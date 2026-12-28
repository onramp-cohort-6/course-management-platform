import { createTRPCRouter } from '~/server/api/trpc';
import { editProcedure, moveProcedure, attachPdfProcedure, removePdfProcedure, addProcedure, publishLessonProcedure } from './course-content.procedure';

export const courseContentRouter = createTRPCRouter({
  add: addProcedure,
  edit: editProcedure,
  move: moveProcedure,
  attachPdf: attachPdfProcedure,
  removePdf: removePdfProcedure,
  publishLesson: publishLessonProcedure,
});
