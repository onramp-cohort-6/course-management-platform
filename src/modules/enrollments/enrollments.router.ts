import { createTRPCRouter } from '~/server/api/trpc';
import { changeProcedure } from './enrollments.procedure';

export const enrollmentsRouter = createTRPCRouter({
  change: changeProcedure,
});
