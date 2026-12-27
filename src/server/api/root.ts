import { dashboardRouter } from '~/modules/dashboard/dashboard.router';
import { itemsRouter } from '~/modules/items/items.router';
import { learningRouter } from '~/modules/learning/learning.router';
import { tenantsRouter } from '~/modules/tenants/tenants.router';
import { createTRPCRouter } from './trpc';

export const appRouter = createTRPCRouter({
  dashboard: dashboardRouter,
  items: itemsRouter,
  learning: learningRouter,
  tenants: tenantsRouter,
});

export type AppRouter = typeof appRouter;
