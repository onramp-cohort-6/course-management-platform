import { adminProcedure } from '~/server/api/trpc';
import { dashboardCountsSchema, directoryInputSchema, directoryOutputSchema } from './dashboard.dto';
import { getDashboardCounts, getMemberDirectory } from './dashboard.service';

export const countsProcedure = adminProcedure.output(dashboardCountsSchema)
  .query(({ ctx }) => getDashboardCounts(ctx.tenantId));

export const membersProcedure = adminProcedure.input(directoryInputSchema).output(directoryOutputSchema)
  .query(({ ctx, input }) => getMemberDirectory({ tenantId: ctx.tenantId, role: input.role }));
