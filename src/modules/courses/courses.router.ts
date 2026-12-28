import { createTRPCRouter } from '~/server/api/trpc';
import { listProcedure, detailsProcedure, createProcedure, updateProcedure, reassignProcedure, assignedProcedure, publishProcedure } from './courses.procedure';

export const coursesRouter = createTRPCRouter({
  list: listProcedure,
  details: detailsProcedure,
  create: createProcedure,
  update: updateProcedure,
  reassign: reassignProcedure,
  assigned: assignedProcedure,
  publish: publishProcedure,
});
