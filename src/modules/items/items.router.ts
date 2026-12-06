import { createTRPCRouter } from '~/server/api/trpc';
import { createItemProcedure, listItemsProcedure } from './items.procedure';

export const itemsRouter = createTRPCRouter({
  list: listItemsProcedure,
  create: createItemProcedure,
});
