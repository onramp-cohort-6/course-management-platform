import { createTRPCRouter } from '~/server/api/trpc';
import { declineAdminRecoveryProcedure, createTenantProcedure, inviteAdminProcedure, listTenantsProcedure, resendAdminInvitationProcedure, tenantBySlugProcedure } from './tenants.procedure';

export const tenantsRouter = createTRPCRouter({
  list: listTenantsProcedure,
  bySlug: tenantBySlugProcedure,
  create: createTenantProcedure,
  inviteAdmin: inviteAdminProcedure,
  declineAdminRecovery: declineAdminRecoveryProcedure,
  resendAdminInvitation: resendAdminInvitationProcedure,
});
