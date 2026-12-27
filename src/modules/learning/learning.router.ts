import { createTRPCRouter } from '~/server/api/trpc';
import { completeLessonProcedure, courseProcedure, joinCourseProcedure, libraryProcedure } from './learning.procedure';

export const learningRouter = createTRPCRouter({
  library: libraryProcedure,
  join: joinCourseProcedure,
  course: courseProcedure,
  completeLesson: completeLessonProcedure,
});
