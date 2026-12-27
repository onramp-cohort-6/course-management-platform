import { z } from 'zod';

export const memberRoleSchema = z.enum(['ADMIN', 'INSTRUCTOR', 'STUDENT']);
export type MemberRole = z.infer<typeof memberRoleSchema>;
