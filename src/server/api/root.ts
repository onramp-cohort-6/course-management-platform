import { itemsRouter } from '~/modules/items/items.router';
import { tenantsRouter } from '~/modules/tenants/tenants.router';
import { createTRPCRouter } from './trpc';

export const appRouter = createTRPCRouter({
  items: itemsRouter,
  tenants: tenantsRouter,
});

export type AppRouter = typeof appRouter;
