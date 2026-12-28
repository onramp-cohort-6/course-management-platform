import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import { listMemberInvitations, outstandingInvitations } from '../invitations/invitations.service';
import { getCourseCompletions } from '../courses/courses.service';
import type { DashboardCounts, DirectoryInput } from './dashboard.dto';

export async function getDashboardCounts(tenantId: string): Promise<DashboardCounts> {
  const [members, invitations, courses, enrollments, completions] = await Promise.all([
    prismaDb.academyMembership.groupBy({ by: ['role'], where: { tenantId }, _count: true }),
    prismaDb.inviteCode.groupBy({
      by: ['role'],
      where: {
        ...outstandingInvitations(tenantId), expiresAt: { gt: new Date() },
        createdBy: { role: { not: 'SUPER_ADMIN' } },
      },
      _count: true,
    }),
    prismaDb.course.groupBy({ by: ['status'], where: { tenantId }, _count: true }),
    prismaDb.enrollment.count({ where: { course: { tenantId }, status: 'ACTIVE' } }),
    getCourseCompletions(tenantId),
  ]);
  const counts = (role: DirectoryInput['role']) => ({
    members: members.find(row => row.role === role)?._count ?? 0,
    invitations: invitations.find(row => row.role === role)?._count ?? 0,
  });
  return {
    ADMIN: counts('ADMIN'), INSTRUCTOR: counts('INSTRUCTOR'), STUDENT: counts('STUDENT'),
    totalCourses: courses.reduce((sum, row) => sum + row._count, 0),
    publishedCourses: courses.find(row => row.status === 'PUBLISHED')?._count ?? 0,
    enrollments,
    completions: completions.reduce((sum, row) => sum + row.completed, 0),
    pendingInvitations: invitations.reduce((sum, row) => sum + row._count, 0),
  };
}

export async function getMemberDirectory({ tenantId, role }: DirectoryInput) {
  const [members, invitations] = await Promise.all([
    prismaDb.academyMembership.findMany({
      where: { tenantId, role },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true, user: { select: { fullName: true, email: true } } },
    }),
    listMemberInvitations(tenantId, role),
  ]);
  return { members, invitations };
}
