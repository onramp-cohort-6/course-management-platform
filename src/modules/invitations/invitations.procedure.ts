import { TRPCError } from '@trpc/server';
import { adminProcedure } from '~/server/api/trpc';
import {
  bulkInputSchema, bulkOutputSchema, deliveryOutputSchema, resendInputSchema,
  revokeInputSchema, revokeOutputSchema, sendInputSchema, type MemberRole,
} from './invitations.dto';
import {
  inviteMember, inviteMembers, revokeInvitation,
  ExistingMemberError, PendingInvitationError, PlatformAccountInvitationError,
} from './invitations.service';

async function deliver(tenantId: string, userId: string, role: MemberRole, recipient: { email: string } | { invitationId: string }) {
  try {
    const delivery = await inviteMember(tenantId, userId, role, recipient);
    if (!delivery) throw new TRPCError({ code: 'CONFLICT', message: 'This invitation is no longer available.' });
    if (delivery !== 'accepted') {
      throw new TRPCError({ code: 'BAD_GATEWAY', message: 'Email delivery could not be confirmed. Try again.' });
    }
    return { success: 'email' in recipient ? `Invitation sent to ${recipient.email}.` : 'Invitation resent.' };
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    if (error instanceof PendingInvitationError) {
      throw new TRPCError({ code: 'CONFLICT', message: 'An Admin invitation already exists. Check the Admins page or contact the Super Admin.' });
    }
    if (error instanceof ExistingMemberError) {
      throw new TRPCError({ code: 'CONFLICT', message: 'This person already belongs to this academy.' });
    }
    if (error instanceof PlatformAccountInvitationError) {
      throw new TRPCError({ code: 'CONFLICT', message: 'This account cannot join an academy.' });
    }
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not send the invitation. Try again.', cause: error });
  }
}

export const sendProcedure = adminProcedure.input(sendInputSchema).output(deliveryOutputSchema)
  .mutation(({ ctx, input }) => deliver(ctx.tenantId, ctx.account.id, input.role, { email: input.email }));

export const resendProcedure = adminProcedure.input(resendInputSchema).output(deliveryOutputSchema)
  .mutation(({ ctx, input }) => deliver(ctx.tenantId, ctx.account.id, input.role, { invitationId: input.invitationId }));

export const revokeProcedure = adminProcedure.input(revokeInputSchema).output(revokeOutputSchema)
  .mutation(async ({ ctx, input }) => {
    const revoked = await revokeInvitation(ctx.tenantId, ctx.account.id, input.invitationId);
    if (!revoked) throw new TRPCError({ code: 'CONFLICT', message: 'This invitation is no longer pending.' });
    return { success: true };
  });

export const bulkProcedure = adminProcedure.input(bulkInputSchema).output(bulkOutputSchema)
  .mutation(({ ctx, input }) => inviteMembers(ctx.tenantId, ctx.account.id, input.role, input.emails));
