import type { UserRole } from '@prisma/client';
import { initTRPC, TRPCError } from '@trpc/server';
import superjson from 'superjson';
import { prismaDb } from 'prisma/prismaDb';
import { z, ZodError } from 'zod';
import { accountAcademies, getCurrentAccount } from '~/server/auth/accounts';

export function createTRPCContext() {
  // Share the database lookup across protected calls in a single HTTP batch.
  let account: ReturnType<typeof getCurrentAccount> | undefined;
  let academies: ReturnType<typeof accountAcademies> | undefined;
  return {
    getAccount: () => (account ??= getCurrentAccount()),
    getAcademies: (userId: string) => (academies ??= accountAcademies(userId)),
  };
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

const academyInput = z.object({ academy: z.string().trim().toLowerCase().min(1).max(60) });

/** Requires a Student membership in the academy named by `input.academy`. */
export const studentProcedure = protectedProcedure
  .input(academyInput)
  .use(async ({ ctx, input, next }) => {
    const membership = await prismaDb.academyMembership.findFirst({
      where: { userId: ctx.account.id, role: 'STUDENT', tenant: { slug: input.academy } },
      select: { tenantId: true },
    });
    if (!membership) throw new TRPCError({ code: 'FORBIDDEN' });

    return next({ ctx: { tenantId: membership.tenantId } });
  });

const adminScope = z.object({ tenantId: z.string().min(1) });

const academyAdmin = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.account.platformRole) throw new TRPCError({ code: 'FORBIDDEN' });
  const { active } = await ctx.getAcademies(ctx.account.id);
  if (active?.role !== 'ADMIN') throw new TRPCError({ code: 'FORBIDDEN' });
  return next({ ctx: { tenantId: active.tenant.id, tenant: active.tenant } });
});

function checkAcademy(expected: string, received: string) {
  if (expected !== received) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Check your academy and Admin access before trying again.' });
  }
}

export const adminProcedure = academyAdmin.input(adminScope)
  .use(({ ctx, input, next }) => {
    checkAcademy(ctx.tenantId, input.tenantId);
    return next();
  });

export const adminFormProcedure = academyAdmin
  .input(z.instanceof(FormData).transform(form => ({ tenantId: form.get('tenantId') })).pipe(adminScope))
  .use(({ ctx, input, next }) => {
    checkAcademy(ctx.tenantId, input.tenantId);
    return next();
  });
