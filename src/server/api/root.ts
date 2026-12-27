import { enrollmentsRouter } from '~/modules/enrollments/enrollments.router';
import { courseContentRouter } from '~/modules/course-content/course-content.router';
import { coursesRouter } from '~/modules/courses/courses.router';
import { academySettingsRouter } from '~/modules/academy-settings/academy-settings.router';
import { dashboardRouter } from '~/modules/dashboard/dashboard.router';
import { invitationsRouter } from '~/modules/invitations/invitations.router';
import { itemsRouter } from '~/modules/items/items.router';
import { learningRouter } from '~/modules/learning/learning.router';
import { tenantsRouter } from '~/modules/tenants/tenants.router';
import { createTRPCRouter } from './trpc';

export const appRouter = createTRPCRouter({
  academySettings: academySettingsRouter,
  courses: coursesRouter,
  courseContent: courseContentRouter,
  enrollments: enrollmentsRouter,
  dashboard: dashboardRouter,
  invitations: invitationsRouter,
  items: itemsRouter,
  learning: learningRouter,
  tenants: tenantsRouter,
});

export type AppRouter = typeof appRouter;
