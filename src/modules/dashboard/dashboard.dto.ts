import { z } from 'zod';
import { memberRoleSchema } from '../invitations/invitations.dto';

export const directoryInputSchema = z.object({ tenantId: z.string().min(1), role: memberRoleSchema });
const counts = z.object({ members: z.number().int(), invitations: z.number().int() });
export const dashboardCountsSchema = z.object({
  ADMIN: counts, INSTRUCTOR: counts, STUDENT: counts,
  totalCourses: z.number().int(),
  publishedCourses: z.number().int(),
  enrollments: z.number().int(),
  completions: z.number().int(),
  pendingInvitations: z.number().int(),
});
export const directoryOutputSchema = z.object({
  members: z.array(z.object({
    createdAt: z.date(),
    user: z.object({ fullName: z.string(), email: z.string() }),
  })),
  invitations: z.array(z.object({
    id: z.string(), createdAt: z.date(), expired: z.boolean(),
    recipientUser: z.object({ email: z.string() }).nullable(),
  })),
});

export type DirectoryInput = z.infer<typeof directoryInputSchema>;
export type DashboardCounts = z.infer<typeof dashboardCountsSchema>;
export type MemberDirectoryData = z.infer<typeof directoryOutputSchema>;
