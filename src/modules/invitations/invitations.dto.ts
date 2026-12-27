import { z } from 'zod';
import { credentialsSchema } from '~/server/auth/validation';

export const memberRoleSchema = z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
export const invitationEmailSchema = credentialsSchema.shape.email;

export type MemberRole = z.infer<typeof memberRoleSchema>;
export type InvitationRecipient = { email: string } | { invitationId: string };

export const sendInputSchema = z.object({ role: memberRoleSchema, email: invitationEmailSchema });
export const revokeInputSchema = z.object({ invitationId: z.string().min(1) });
export const resendInputSchema = revokeInputSchema.extend({ role: memberRoleSchema });
export const deliveryOutputSchema = z.object({ success: z.string() });
export const revokeOutputSchema = z.object({ success: z.boolean() });
