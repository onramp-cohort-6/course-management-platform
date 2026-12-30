import 'server-only';
import { createHmac, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prismaDb } from 'prisma/prismaDb';
import { digestInviteCode } from '~/server/auth/secrets';
import { buildAdminInvitation } from '~/server/email/admin-invitation';
import { sendEmail } from '~/server/email/send-email';
import type { InviteAdminInput } from '../tenants/tenants.dto';
import { invitationEmailSchema, type MemberRole, type BulkRole, type InvitationRecipient } from './invitations.dto';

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

export async function revokeInvitation(tenantId: string, userId: string, invitationId: string) {
  const now = new Date();
  const { count } = await prismaDb.inviteCode.updateMany({
    where: {
      id: invitationId, ...outstandingInvitations(tenantId), createdBy: { role: { not: 'SUPER_ADMIN' } },
      expiresAt: { gt: now },
      tenant: { memberships: { some: { userId, role: 'ADMIN' } } },
    },
    data: { revokedAt: now },
  });
  return count > 0;
}

export async function inviteMembers(tenantId: string, userId: string, role: BulkRole, emails: string[]) {
  const results: { email: string; message: string; sent: boolean }[] = [];
  const seen = new Set<string>();
  async function send(email: string) {
    const parsed = invitationEmailSchema.safeParse(email);
    let message = 'Invalid email';
    let sent = false;
    if (parsed.success && seen.has(parsed.data)) {
      message = 'Duplicate in file';
    } else if (parsed.success) {
      seen.add(parsed.data);
      try {
        const delivery = await inviteMember(tenantId, userId, role, { email: parsed.data, bulk: true });
        sent = delivery === 'accepted';
        message = sent ? 'Sent' : delivery ? 'Delivery unconfirmed. Use Resend.' : 'Admin access required';
      } catch (error) {
        if (error instanceof ExistingMemberError) message = 'Already a member';
        else if (error instanceof PendingInvitationError) message = 'Already invited';
        else if (error instanceof PlatformAccountInvitationError) message = 'Platform account';
        else message = 'Could not send';
      }
    }
    return { email, sent, message };
  }

  // Validate and mark duplicates before each send awaits I/O. Promise.all preserves CSV order.
  const batchSize = 4;
  for (let index = 0; index < emails.length; index += batchSize) {
    results.push(...await Promise.all(emails.slice(index, index + batchSize).map(send)));
  }
  return results;
}

function invitationCode(id: string) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('An auth secret is required to issue Admin invitations.');
  return createHmac('sha256', secret).update(`admin-invitation:v1:${id}`).digest('base64url').slice(0, 32);
}

const deliverySelection = {
  role: true,
  id: true,
  expiresAt: true,
  codeHash: true,
  emailSentAt: true,
  recipientUser: { select: { email: true, passwordHash: true } },
  tenant: { select: { name: true } },
} satisfies Prisma.InviteCodeSelect;

type InvitationOptions = {
  tenantId: string;
  email: string;
  createdById: string;
  requestId?: string;
  role?: MemberRole;
  bulk?: boolean;
  academyIssuer?: boolean;
};

export async function createAcademyInvitation(tx: Prisma.TransactionClient, options: InvitationOptions) {
  const { tenantId, email, createdById, requestId, role = 'ADMIN', bulk, academyIssuer } = options;
  const recipient = await tx.user.upsert({
    where: { email },
    update: { updatedAt: new Date() },
    create: { email, fullName: email, tenantId, role },
    select: { id: true, role: true },
  });
  if (recipient.role === 'SUPER_ADMIN') throw new PlatformAccountInvitationError();

  if (await tx.academyMembership.findUnique({
    where: { userId_tenantId: { userId: recipient.id, tenantId } },
  })) throw new ExistingMemberError();

  const outstanding = { tenantId, recipientUserId: recipient.id, role, usedAt: null, revokedAt: null };
  if (bulk && await tx.inviteCode.findFirst({
    where: { ...outstanding, role: { in: ['INSTRUCTOR', 'STUDENT'] }, expiresAt: { gt: new Date() } },
    select: { id: true },
  })) throw new PendingInvitationError();
  if (academyIssuer && role === 'ADMIN' && await tx.inviteCode.findFirst({
    where: { ...outstanding, OR: [{ createdBy: { role: 'SUPER_ADMIN' } }, { expiresAt: { gt: new Date() } }] },
    select: { id: true },
  })) throw new PendingInvitationError();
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
      role,
      tenant: { connect: { id: tenantId } },
      recipientUser: { connect: { id: recipient.id } },
      createdBy: { connect: { id: createdById, ...(role === 'ADMIN' && !academyIssuer ? { role: 'SUPER_ADMIN' as const } : {}) } },
    },
    select: deliverySelection,
  });
}

export class PendingInvitationError extends Error {}
export class ExistingMemberError extends Error {}
export class PlatformAccountInvitationError extends Error {}

export async function deliverInvitation(invite: Prisma.InviteCodeGetPayload<{ select: typeof deliverySelection }>, resend = false) {
  if (invite.emailSentAt && !resend) return 'accepted' as const;
  const code = invitationCode(invite.id);
  if (!invite.recipientUser || digestInviteCode(code) !== invite.codeHash) return 'failed' as const;
  const content = await buildAdminInvitation({
    code,
    academyName: invite.tenant.name,
    role: invite.role,
    passwordSetupRequired: invite.recipientUser.passwordHash === null,
  }).catch(() => {
    console.error('Could not render the Admin invitation email.');
  });
  if (content === null) return 'not_configured' as const;
  if (!content) return 'failed' as const;
  const idempotencyKey = invite.emailSentAt ? randomUUID() : invite.id;
  const delivery = await sendEmail(invite.recipientUser.email, { ...content, idempotencyKey });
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

export async function inviteMember(
  tenantId: string,
  userId: string,
  role: MemberRole,
  recipient: InvitationRecipient,
) {
  const invitation = await prismaDb.$transaction(async (tx) => {
    const membership = await tx.academyMembership.findFirst({
      where: { userId, role: 'ADMIN', tenantId },
      select: { tenantId: true },
    });
    if (!membership) return null;
    if ('email' in recipient) {
      return createAcademyInvitation(tx, { tenantId, email: recipient.email, createdById: userId, role, bulk: recipient.bulk, academyIssuer: true });
    }

    const where = {
      id: recipient.invitationId, tenantId, role, usedAt: null, revokedAt: null,
      createdBy: { role: { not: 'SUPER_ADMIN' as const } },
      recipientUser: { memberships: { none: { tenantId } } },
    };
    const invite = await tx.inviteCode.findUnique({ where, select: deliverySelection });
    if (!invite?.recipientUser) return null;
    const now = new Date();
    if (invite.expiresAt > now) return invite;

    // Only one concurrent request can replace an expired invitation.
    const revoked = await tx.inviteCode.updateMany({ where, data: { revokedAt: now } });
    if (!revoked.count) return null;
    return createAcademyInvitation(tx, { tenantId, email: invite.recipientUser.email, createdById: userId, role, academyIssuer: true });
  });
  return invitation && deliverInvitation(invitation, 'invitationId' in recipient);
}

export async function inviteAdmin({ slug, email, requestId }: InviteAdminInput, createdById: string) {
  const invite = await prismaDb.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({ where: { slug }, select: { id: true } });
    return createAcademyInvitation(tx, { tenantId: tenant.id, email, createdById, requestId });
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
