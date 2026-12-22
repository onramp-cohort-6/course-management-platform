import { createTRPCRouter } from '~/server/api/trpc';
import { createTenantProcedure, inviteAdminProcedure, listTenantsProcedure, resendAdminInvitationProcedure, tenantBySlugProcedure } from './tenants.procedure';

export const tenantsRouter = createTRPCRouter({
  list: listTenantsProcedure,
  bySlug: tenantBySlugProcedure,
  create: createTenantProcedure,
  inviteAdmin: inviteAdminProcedure,
  resendAdminInvitation: resendAdminInvitationProcedure,
});
