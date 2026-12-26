import { createHmac, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prismaDb } from 'prisma/prismaDb';
import { digestInviteCode } from '~/server/auth/secrets';
import { buildAdminInvitation } from '~/server/email/admin-invitation';
import { sendEmail } from '~/server/email/send-email';
import { removeAcademyLogo, uploadAcademyLogo } from '~/server/storage/academy-logos';
import type { CreateTenantInput, InviteAdminInput } from './tenants.dto';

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
    return createAdminInvitation(tx, tenant.id, adminEmail, createdById);
  }).catch(async (error) => {
    if (uploaded) await removeAcademyLogo(uploaded.key);
    throw error;
  });
  const delivery = await deliverInvitation(invitation);
  return { slug, name, invitation: { id: invitation.id, recipientEmail: adminEmail, delivery } };
}

function invitationCode(id: string) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('An auth secret is required to issue Admin invitations.');
  return createHmac('sha256', secret).update(`admin-invitation:v1:${id}`).digest('base64url').slice(0, 32);
}

const deliverySelection = {
  id: true,
  codeHash: true,
  emailSentAt: true,
  recipientUser: { select: { email: true, passwordHash: true } },
  tenant: { select: { name: true } },
} satisfies Prisma.InviteCodeSelect;

async function createAdminInvitation(tx: Prisma.TransactionClient, tenantId: string, email: string, createdById: string, requestId?: string) {
  const recipient = await tx.user.upsert({
    where: { email },
    update: { updatedAt: new Date() },
    create: { email, fullName: email, tenantId, role: 'ADMIN' },
    select: { id: true, role: true },
  });
  if (recipient.role === 'SUPER_ADMIN') throw new PlatformAccountInvitationError();

  if (await tx.academyMembership.findUnique({
    where: { userId_tenantId: { userId: recipient.id, tenantId } },
  })) throw new ExistingMemberError();

  const outstanding = { tenantId, recipientUserId: recipient.id, role: 'ADMIN' as const, usedAt: null, revokedAt: null };
  if (requestId) {
    await tx.inviteCode.update({
      where: { id: requestId, ...outstanding, recoveryRequestedAt: { not: null }, recoveryDecision: null, expiresAt: { lte: new Date() } },
      data: { revokedAt: new Date(), recoveryDecision: 'APPROVED' },
    });
  }
  // A manually issued replacement also fulfills a pending request.
  await tx.inviteCode.updateMany({
    where: { ...outstanding, recoveryRequestedAt: { not: null } },
    data: { revokedAt: new Date(), recoveryDecision: 'APPROVED' },
  });
  await tx.inviteCode.updateMany({ where: outstanding, data: { revokedAt: new Date() } });

  const id = randomUUID();
  const code = invitationCode(id);
  return tx.inviteCode.create({
    data: {
      id,
      codeHash: digestInviteCode(code),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      role: 'ADMIN',
      tenant: { connect: { id: tenantId } },
      recipientUser: { connect: { id: recipient.id } },
      createdBy: { connect: { id: createdById, role: 'SUPER_ADMIN' } },
    },
    select: deliverySelection,
  });
}

export class ExistingMemberError extends Error {}
export class PlatformAccountInvitationError extends Error {}

async function deliverInvitation(invite: Prisma.InviteCodeGetPayload<{ select: typeof deliverySelection }>) {
  if (invite.emailSentAt) return 'accepted' as const;
  const code = invitationCode(invite.id);
  if (!invite.recipientUser || digestInviteCode(code) !== invite.codeHash) return 'failed' as const;
  const content = await buildAdminInvitation({
    code,
    academyName: invite.tenant.name,
    passwordSetupRequired: invite.recipientUser.passwordHash === null,
  }).catch(() => {
    console.error('Could not render the Admin invitation email.');
  });
  if (content === null) return 'not_configured' as const;
  if (!content) return 'failed' as const;
  const delivery = await sendEmail(invite.recipientUser.email, { ...content, idempotencyKey: invite.id });
  if (delivery === 'accepted') {
    try {
      await prismaDb.inviteCode.update({ where: { id: invite.id }, data: { emailSentAt: new Date() } });
    } catch {
      // A later retry can recover the provider result with the same idempotency key.
      console.error('Could not record Admin invitation email status.');
    }
  }
  return delivery;
}

export async function inviteAdmin({ slug, email, requestId }: InviteAdminInput, createdById: string) {
  const invite = await prismaDb.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { slug }, select: { id: true } });
    return createAdminInvitation(tx, tenant.id, email, createdById, requestId);
  });
  const delivery = await deliverInvitation(invite);
  return { id: invite.id, recipientEmail: email, delivery };
}

export async function declineAdminRecovery(slug: string, id: string) {
  const result = await prismaDb.inviteCode.updateMany({
    where: {
      id, tenant: { slug }, role: 'ADMIN', recipientUserId: { not: null },
      recoveryRequestedAt: { not: null }, recoveryDecision: null,
      usedAt: null, revokedAt: null, expiresAt: { lte: new Date() },
    },
    data: { revokedAt: new Date(), recoveryDecision: 'DECLINED' },
  });
  return result.count === 1;
}

export async function resendAdminInvitation(slug: string, id: string) {
  const invite = await prismaDb.inviteCode.findUnique({
    where: {
      id,
      role: 'ADMIN',
      tenant: { slug },
      recipientUser: { memberships: { none: { tenant: { slug } } } },
      usedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: deliverySelection,
  });
  return invite?.recipientUser ? deliverInvitation(invite) : null;
}
