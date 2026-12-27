import { createTRPCRouter } from '~/server/api/trpc';
import { addProcedure, publishLessonProcedure } from './course-content.procedure';

export const courseContentRouter = createTRPCRouter({
  add: addProcedure,
  publishLesson: publishLessonProcedure,
});
