import { createTRPCRouter } from '~/server/api/trpc';
import { countsProcedure, membersProcedure } from './dashboard.procedure';

export const dashboardRouter = createTRPCRouter({
  counts: countsProcedure,
  members: membersProcedure,
});
