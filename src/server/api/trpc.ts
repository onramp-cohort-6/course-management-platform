import type { UserRole } from '@prisma/client';
import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { ZodError } from 'zod';
import { getCurrentAccount } from '~/server/auth/accounts';

export function createTRPCContext() {
  // Share the database lookup across protected calls in a single HTTP batch.
  let account: ReturnType<typeof getCurrentAccount> | undefined;
  return { getAccount: () => (account ??= getCurrentAccount()) };
}

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;

export const publicProcedure = t.procedure;

export const protectedProcedure = publicProcedure.use(async ({ ctx, next }) => {
  const account = await ctx.getAccount();
  if (!account) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  return next({ ctx: { account } });
});

export const roleProtectedProcedure = (roles: readonly Extract<UserRole, 'SUPER_ADMIN'>[]) =>
  protectedProcedure.use(({ ctx, next }) => {
    if (!ctx.account.platformRole || !roles.includes(ctx.account.platformRole)) {
      throw new TRPCError({ code: 'FORBIDDEN' });
    }

    return next();
  });
