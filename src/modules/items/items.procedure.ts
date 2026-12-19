import { publicProcedure } from '~/server/api/trpc';
import { createItemInputSchema, createItemOutputSchema, listItemsOutputSchema } from './items.dto';
import { createItem, listItems } from './items.service';

export const listItemsProcedure = publicProcedure.output(listItemsOutputSchema).query(() => listItems());

export const createItemProcedure = publicProcedure
  .input(createItemInputSchema)
  .output(createItemOutputSchema)
  .mutation(({ input }) => createItem(input));
