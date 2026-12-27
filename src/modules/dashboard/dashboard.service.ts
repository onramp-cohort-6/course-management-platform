import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import { listMemberInvitations, outstandingInvitations } from '../invitations/invitations.service';
import type { DirectoryCounts, DirectoryInput } from './dashboard.dto';

export async function getDirectoryCounts(tenantId: string): Promise<DirectoryCounts> {
  const [members, invitations] = await Promise.all([
    prismaDb.academyMembership.groupBy({ by: ['role'], where: { tenantId }, _count: true }),
    prismaDb.inviteCode.groupBy({
      by: ['role'], where: { ...outstandingInvitations(tenantId), expiresAt: { gt: new Date() } }, _count: true,
    }),
  ]);
  const counts = (role: keyof DirectoryCounts) => ({
    members: members.find(row => row.role === role)?._count ?? 0,
    invitations: invitations.find(row => row.role === role)?._count ?? 0,
  });
  return { INSTRUCTOR: counts('INSTRUCTOR'), STUDENT: counts('STUDENT') };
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
