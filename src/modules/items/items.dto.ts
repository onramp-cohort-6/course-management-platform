import { z } from 'zod';

export const itemSchema = z.object({
  id: z.number(),
  title: z.string(),
  created_at: z.date(),
  updated_at: z.date(),
});

export const listItemsOutputSchema = z.array(itemSchema);

export const createItemInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

export const createItemOutputSchema = itemSchema;

export type Item = z.infer<typeof itemSchema>;
export type CreateItemInput = z.infer<typeof createItemInputSchema>;
