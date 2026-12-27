import { z } from 'zod';

export const courseMemberSchema = z.object({ id: z.string(), fullName: z.string(), email: z.string() });
export const courseStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export const courseMutationSchema = z.object({ success: z.boolean() });
