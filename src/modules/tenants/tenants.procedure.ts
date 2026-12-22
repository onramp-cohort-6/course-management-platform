import { Prisma } from '@prisma/client';
import { TRPCError } from '@trpc/server';
import { roleProtectedProcedure } from '~/server/api/trpc';
import { AcademyLogoStorageError, InvalidAcademyLogoError } from '~/server/storage/academy-logos';
import {
  createTenantRequestSchema, createTenantOutputSchema, invitationDeliverySchema, inviteAdminInputSchema,
  inviteAdminOutputSchema, listTenantsOutputSchema, resendAdminInvitationInputSchema, tenantBySlugInputSchema, tenantSchema,
} from './tenants.dto';
import { createTenant, findTenantBySlug, inviteAdmin, listTenants, PlatformAccountInvitationError, resendAdminInvitation } from './tenants.service';

const superAdminProcedure = roleProtectedProcedure(['SUPER_ADMIN']);

export const listTenantsProcedure = superAdminProcedure
  .output(listTenantsOutputSchema)
  .query(() => listTenants());

export const tenantBySlugProcedure = superAdminProcedure
  .input(tenantBySlugInputSchema)
  .output(tenantSchema.nullable())
  .query(({ input }) => findTenantBySlug(input.slug));

export const createTenantProcedure = superAdminProcedure
  .input(createTenantRequestSchema)
  .output(createTenantOutputSchema)
  .mutation(async ({ input: { logo, ...fields }, ctx }) => {
    try {
      return await createTenant(fields, ctx.account.id, logo);
    } catch (error) {
      if (error instanceof InvalidAcademyLogoError) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: error.message });
      }
      if (error instanceof AcademyLogoStorageError) {
        throw new TRPCError({ code: 'SERVICE_UNAVAILABLE', message: error.message, cause: error.cause });
      }
      if (error instanceof PlatformAccountInvitationError) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Use an academy Admin email address instead of a Super Admin account.' });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' &&
          Array.isArray(error.meta?.target) && error.meta.target.includes('slug')) {
        throw new TRPCError({ code: 'CONFLICT', message: 'That slug is already in use. Choose another.' });
      }
      throw error;
    }
  });

export const inviteAdminProcedure = superAdminProcedure
  .input(inviteAdminInputSchema)
  .output(inviteAdminOutputSchema)
  .mutation(async ({ input, ctx }) => {
    try {
      return await inviteAdmin(input, ctx.account.id);
    } catch (error) {
      if (error instanceof PlatformAccountInvitationError) {
        throw new TRPCError({ code: 'CONFLICT', message: 'Use an academy Admin email address instead of a Super Admin account.' });
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'The academy or invite issuer is unavailable.' });
      }
      throw error;
    }
  });

export const resendAdminInvitationProcedure = superAdminProcedure
  .input(resendAdminInvitationInputSchema)
  .output(invitationDeliverySchema)
  .mutation(async ({ input }) => {
    const delivery = await resendAdminInvitation(input.slug, input.id);
    if (!delivery) throw new TRPCError({ code: 'NOT_FOUND', message: 'This invitation is no longer available.' });
    return delivery;
  });
