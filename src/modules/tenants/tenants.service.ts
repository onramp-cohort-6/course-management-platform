import { createAcademyInvitation, deliverInvitation } from '../invitations/invitations.service';
import type { Prisma } from '@prisma/client';
import { prismaDb } from 'prisma/prismaDb';
import { removeAcademyLogo, uploadAcademyLogo } from '~/server/storage/academy-logos';
import type { CreateTenantInput } from './tenants.dto';

const tenantSummary = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
  primaryColor: true,
  memberships: {
    where: { role: 'ADMIN' },
    take: 1,
    select: { userId: true },
  },
  inviteCodes: {
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, createdAt: true, expiresAt: true, usedAt: true, emailSentAt: true,
      revokedAt: true, recoveryRequestedAt: true, recoveryDecision: true,
      recipientUser: { select: { email: true } },
    },
  },
} as const;

function withInviteStatuses({ memberships, ...tenant }: Prisma.TenantGetPayload<{ select: typeof tenantSummary }>, now: Date) {
  return {
    ...tenant,
    hasAdmin: memberships.length > 0,
    inviteCodes: tenant.inviteCodes.map(({ id, createdAt, usedAt, expiresAt, emailSentAt, recipientUser, revokedAt, recoveryRequestedAt, recoveryDecision }) => ({
      id,
      createdAt,
      recipientEmail: recipientUser?.email ?? null,
      emailSentAt,
      recoveryRequested: Boolean(recoveryRequestedAt && !revokedAt && !usedAt),
      canRetry: Boolean(recipientUser && !revokedAt && !usedAt && expiresAt > now && !emailSentAt),
      status: recoveryDecision === 'DECLINED' ? 'Declined' as const
        : recoveryDecision === 'APPROVED' ? 'Approved' as const
        : usedAt ? 'Accepted' as const
        : revokedAt ? 'Revoked' as const
        : expiresAt <= now ? 'Expired' as const : 'Pending' as const,
    })),
  };
}

export async function listTenants() {
  const tenants = await prismaDb.tenant.findMany({
    select: tenantSummary,
    orderBy: [{ name: 'asc' }, { slug: 'asc' }],
  });
  const now = new Date();
  return tenants.map((tenant) => withInviteStatuses(tenant, now));
}

export async function findTenantBySlug(slug: string) {
  const tenant = await prismaDb.tenant.findUnique({ where: { slug }, select: tenantSummary });
  return tenant && withInviteStatuses(tenant, new Date());
}

export async function createTenant({ name, slug, primaryColor, logoUrl, adminEmail }: CreateTenantInput, createdById: string, logo?: File) {
  const uploaded = logo ? await uploadAcademyLogo(logo) : undefined;
  const invitation = await prismaDb.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: { name, slug, primaryColor: primaryColor || null, logoUrl: uploaded?.url ?? (logoUrl || null) },
      select: { id: true },
    });
    return createAcademyInvitation(tx, { tenantId: tenant.id, email: adminEmail, createdById });
  }).catch(async (error) => {
    if (uploaded) await removeAcademyLogo(uploaded.key);
    throw error;
  });
  const delivery = await deliverInvitation(invitation);
  return { slug, name, invitation: { id: invitation.id, recipientEmail: adminEmail, delivery } };
}
