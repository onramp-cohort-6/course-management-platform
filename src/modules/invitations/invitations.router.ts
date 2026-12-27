import { createTRPCRouter } from '~/server/api/trpc';
import { resendProcedure, revokeProcedure, sendProcedure } from './invitations.procedure';

export const invitationsRouter = createTRPCRouter({
  send: sendProcedure,
  resend: resendProcedure,
  revoke: revokeProcedure,
});
