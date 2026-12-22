import { roleProtectedProcedure } from '~/server/api/trpc';
import { createItemInputSchema, createItemOutputSchema, listItemsOutputSchema } from './items.dto';
import { createItem, listItems } from './items.service';

const platformItemsProcedure = roleProtectedProcedure(['SUPER_ADMIN']);

export const listItemsProcedure = platformItemsProcedure.output(listItemsOutputSchema).query(() => listItems());

export const createItemProcedure = platformItemsProcedure
  .input(createItemInputSchema)
  .output(createItemOutputSchema)
  .mutation(({ input }) => createItem(input));
