import { z } from 'zod';
import { credentialsSchema } from '~/server/auth/validation';

export const memberRoleSchema = z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
export const invitationEmailSchema = credentialsSchema.shape.email;
export const bulkEmailsSchema = z.array(z.string().max(254)).min(1).max(50);
export const bulkRoleSchema = memberRoleSchema.exclude(['ADMIN']);

export type MemberRole = z.infer<typeof memberRoleSchema>;
export type BulkRole = z.infer<typeof bulkRoleSchema>;
export type InvitationRecipient = { email: string; bulk?: boolean } | { invitationId: string };

export const sendInputSchema = z.object({ role: memberRoleSchema, email: invitationEmailSchema });
export const revokeInputSchema = z.object({ invitationId: z.string().min(1) });
export const resendInputSchema = revokeInputSchema.extend({ role: memberRoleSchema });
export const bulkInputSchema = z.object({ role: bulkRoleSchema, emails: bulkEmailsSchema });
export const deliveryOutputSchema = z.object({ success: z.string() });
export const revokeOutputSchema = z.object({ success: z.boolean() });
export const bulkOutputSchema = z.array(z.object({ email: z.string(), message: z.string(), sent: z.boolean() }));
