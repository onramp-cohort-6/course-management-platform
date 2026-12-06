import { prismaDb } from 'prisma/prismaDb';
import type { CreateItemInput } from './items.dto';

export function listItems() {
  return prismaDb.items.findMany({
    orderBy: { created_at: 'desc' },
  });
}

export function createItem(input: CreateItemInput) {
  return prismaDb.items.create({
    data: { title: input.title },
  });
}
