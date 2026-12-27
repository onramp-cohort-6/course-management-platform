import { adminProcedure } from '~/server/api/trpc';
import { directoryCountsSchema, directoryInputSchema, directoryOutputSchema } from './dashboard.dto';
import { getDirectoryCounts, getMemberDirectory } from './dashboard.service';

export const countsProcedure = adminProcedure.output(directoryCountsSchema)
  .query(({ ctx }) => getDirectoryCounts(ctx.tenantId));

export const membersProcedure = adminProcedure.input(directoryInputSchema).output(directoryOutputSchema)
  .query(({ ctx, input }) => getMemberDirectory({ tenantId: ctx.tenantId, role: input.role }));
