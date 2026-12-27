import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import type { MemberRole } from './invitations.dto';

export function outstandingInvitations(tenantId: string) {
  return {
    tenantId, usedAt: null, revokedAt: null,
    recipientUser: { memberships: { none: { tenantId } } },
  };
}

export async function listMemberInvitations(tenantId: string, role: MemberRole) {
  const invitations = await prismaDb.inviteCode.findMany({
    where: {
      role, ...outstandingInvitations(tenantId),
      createdBy: { role: { not: 'SUPER_ADMIN' } },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, expiresAt: true, createdAt: true, recipientUser: { select: { email: true } } },
  });
  const now = new Date();
  return invitations.map(({ expiresAt, ...invite }) => ({ ...invite, expired: expiresAt <= now }));
}
