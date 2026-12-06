import { itemsRouter } from '~/modules/items/items.router';
import { createTRPCRouter } from './trpc';

export const appRouter = createTRPCRouter({
  items: itemsRouter,
});

export type AppRouter = typeof appRouter;
