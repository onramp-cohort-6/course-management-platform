import { cache } from 'react';
import { cookies } from 'next/headers';
import { sendEmail } from '../email/send-email';
import { Prisma, type UserRole } from '@prisma/client';
import { prismaDb } from 'prisma/prismaDb';
import { verificationHash, verifyInvitationEmail } from './invitation-verification';
import { auth } from './config';
import { digestInviteCode, hashPassword } from './secrets';

type SignupInput = { fullName: string; email: string; password: string; inviteCode: string };

export const accountRoleLabels = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  INSTRUCTOR: 'Instructor',
  STUDENT: 'Student',
} satisfies Record<UserRole, string>;

class ExistingMemberError extends Error {}

const registrationRoles = { in: ['STUDENT', 'INSTRUCTOR'] } satisfies Prisma.EnumAcademyRoleFilter;

function expiredAdmin(code: string) {
  return {
    codeHash: digestInviteCode(code), role: 'ADMIN' as const, usedAt: null,
    expiresAt: { lte: new Date() }, recipientUserId: { not: null },
  };
}

export function findExpiredAdminInvitation(code: string) {
  return prismaDb.inviteCode.findUnique({
    where: {
      ...expiredAdmin(code),
      OR: [{ revokedAt: null }, { recoveryDecision: { not: null } }],
    },
    select: {
      id: true, tenantId: true, recipientUserId: true, recoveryRequestedAt: true, recoveryDecision: true, revokedAt: true,
      recipientUser: { select: { email: true } },
      createdBy: { select: { email: true, role: true } },
      tenant: { select: { name: true } },
    },
  });
}

export async function verifySignupEmail(inviteCode: string, email: string, code?: string) {
  const now = new Date();
  const invite = await prismaDb.inviteCode.findUnique({
    where: {
      ...availableInvitation(inviteCode, now), role: registrationRoles, recipientUserId: null,
    },
    select: { id: true },
  });
  if (!invite) {
    return { error: 'This invitation is unavailable. Ask your academy for a new invitation.' };
  }
  if (await prismaDb.user.findUnique({ where: { email, passwordHash: { not: null } } })) {
    return { error: 'You already have an account. Sign in to accept this invitation.' };
  }
  return verifyInvitationEmail(invite.id, inviteCode, email, code);
}

export async function requestAdminReplacement(code: string, verificationCode?: string) {
  const invite = await findExpiredAdminInvitation(code);
  if (invite?.createdBy.role !== 'SUPER_ADMIN') return { error: 'Contact your academy for a new invitation.' };
  if (!invite.recipientUser || invite.revokedAt) return { error: 'This invitation is unavailable.' };
  if (invite.recipientUserId && await prismaDb.academyMembership.findUnique({
    where: { userId_tenantId: { userId: invite.recipientUserId, tenantId: invite.tenantId } },
  })) return { error: 'You already belong to this academy. Ask your academy about role changes.' };
  const email = invite.recipientUser.email;
  if (invite.recoveryRequestedAt) return { requested: true };
  const check = await verifyInvitationEmail(invite.id, code, email, verificationCode);
  if (!check.proof) return check;

  const proofHash = verificationHash(email, code, check.proof);
  try {
    await prismaDb.$transaction(async (tx) => {
      await tx.inviteCode.update({
        where: {
          ...expiredAdmin(code), revokedAt: null, recoveryRequestedAt: null, recipientUser: { email },
          verifications: { some: { email, hash: proofHash, expiresAt: { gt: new Date() } } },
        },
        data: { recoveryRequestedAt: new Date() },
      });
      await tx.invitationVerification.deleteMany({ where: { inviteId: invite.id } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') return { requested: true };
      if (error.code === 'P2025') return { error: 'This invitation is unavailable.' };
    }
    throw error;
  }
  await sendEmail(invite.createdBy.email, {
    subject: 'Admin invitation replacement requested',
    text: email + ' requested a new Admin invitation for ' + invite.tenant.name +
      '. Review the request in the academy’s Admin invitations panel.',
  });
  return { requested: true };
}

export async function createInvitedAccount({ fullName, email, password, inviteCode }: SignupInput, proof: string) {
  if (proof && !/^[a-f0-9]{64}$/.test(proof)) return 'invalid_invite';
  const passwordHash = await hashPassword(password);

  try {
    await prismaDb.$transaction(async (transaction) => {
      const invite = await claimInvitation(transaction, inviteCode, undefined, {
        role: registrationRoles,
        ...(proof ? {
          recipientUserId: null,
          verifications: { some: {
            email, hash: verificationHash(email, inviteCode, proof), expiresAt: { gt: new Date() },
          } },
        } : {
          recipientUser: { email, passwordHash: null, role: { not: 'SUPER_ADMIN' } },
        }),
      });
      const data = {
        fullName, passwordHash, role: invite.role, tenantId: invite.tenantId,
        memberships: { create: { tenantId: invite.tenantId, role: invite.role } },
      };
      const existing = invite.recipientUserId
        ? { id: invite.recipientUserId }
        : await transaction.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) {
        await transaction.user.update({ where: { id: existing.id, email, passwordHash: null }, data });
      } else {
        await transaction.user.create({ data: { email, ...data } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') return 'invalid_invite';
      if (error.code === 'P2002') return 'duplicate_email';
    }
    throw error;
  }
  return 'created';
}

function availableInvitation(code: string, now: Date) {
  return {
    codeHash: digestInviteCode(code),
    usedAt: null,
    revokedAt: null,
    expiresAt: { gt: now },
  } satisfies Prisma.InviteCodeWhereUniqueInput;
}

function invitationRecipient(userId?: string) {
  return userId
    ? { OR: [{ recipientUserId: userId }, { recipientUserId: null }] }
    : { recipientUserId: null };
}

function claimInvitation(transaction: Prisma.TransactionClient, code: string, userId?: string, verification?: Prisma.InviteCodeWhereInput) {
  const now = new Date();
  return transaction.inviteCode.update({
    where: {
      ...availableInvitation(code, now),
      ...(verification ? {} : invitationRecipient(userId)),
      AND: verification,
    },
    data: { usedAt: now, verifications: { deleteMany: {} } },
    select: { tenantId: true, role: true, recipientUserId: true },
  });
}

export function findLinkedMemberInvitation(code: string) {
  return prismaDb.inviteCode.findUnique({
    where: {
      ...availableInvitation(code, new Date()), role: registrationRoles, recipientUserId: { not: null },
    },
    select: {
      role: true, tenant: { select: { name: true } },
      recipientUser: { select: { email: true, passwordHash: true } },
    },
  });
}

export function findAvailableInvitation(code: string, account?: { id: string }) {
  return prismaDb.inviteCode.findUnique({
    where: {
      ...availableInvitation(code, new Date()),
      ...invitationRecipient(account?.id),
    },
    select: { role: true, tenant: { select: { name: true } } },
  });
}

export async function acceptAcademyInvitation(code: string, account: { id: string }) {
  try {
    return await prismaDb.$transaction(async (transaction) => {
      const invite = await claimInvitation(transaction, code, account.id);
      // A second invite to the same academy must preserve the existing role.
      const result = await transaction.academyMembership.createMany({
        data: { userId: account.id, tenantId: invite.tenantId, role: invite.role },
        skipDuplicates: true,
      });
      if (!result.count && invite.role === 'ADMIN') throw new ExistingMemberError();
      return { tenantId: invite.tenantId, alreadyMember: result.count === 0 };
    });
  } catch (error) {
    if (error instanceof ExistingMemberError) return 'already-member' as const;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return null;
    throw error;
  }
}

export async function findLinkedAdminInvitation(code: string) {
  const invite = await prismaDb.inviteCode.findUnique({
    where: { ...availableInvitation(code, new Date()), role: 'ADMIN', recipientUserId: { not: null } },
    select: { tenant: { select: { name: true } }, recipientUser: { select: { passwordHash: true } } },
  });
  return invite?.recipientUser && { academyName: invite.tenant.name, pending: invite.recipientUser.passwordHash === null };
}

export async function activateInvitedAdmin({ inviteCode, email, fullName, password }: SignupInput) {
  const passwordHash = await hashPassword(password);
  try {
    return await prismaDb.$transaction(async (transaction) => {
      const now = new Date();
      const claimed = await transaction.inviteCode.updateMany({
        where: {
          ...availableInvitation(inviteCode, now),
          role: 'ADMIN',
          recipientUser: { is: { email, passwordHash: null } },
        },
        data: { usedAt: now },
      });
      if (!claimed.count) return false;

      const invite = await transaction.inviteCode.findUniqueOrThrow({
        where: { codeHash: digestInviteCode(inviteCode) },
        select: { recipientUserId: true, tenantId: true },
      });
      const userId = invite.recipientUserId;
      if (!userId) throw new Error('Admin activation requires a linked account.');
      // An account can have several invites. Only the first activation may set its password.
      await transaction.user.update({
        where: { id: userId, passwordHash: null },
        data: { fullName, passwordHash },
      });
      await transaction.academyMembership.create({
        data: { userId, tenantId: invite.tenantId, role: 'ADMIN' },
      });
      return true;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2025', 'P2002'].includes(error.code)) return false;
    throw error;
  }
}

export const academyCookie = 'active-academy';

export const accountAcademies = cache(async (userId: string) => {
  const selected = (await cookies()).get(academyCookie)?.value;
  const memberships = await prismaDb.academyMembership.findMany({
    where: { userId },
    orderBy: [{ tenant: { name: 'asc' } }, { tenant: { slug: 'asc' } }],
    select: { role: true, tenant: { select: { name: true, id: true, slug: true, logoUrl: true, primaryColor: true } } },
  });
  const active = memberships.find(({ tenant }) => tenant.id === selected) ??
    (memberships.length === 1 ? memberships[0] : undefined);
  return { memberships, active };
});

export function findAcademyMembership(userId: string, slug: string) {
  return prismaDb.academyMembership.findFirst({
    where: { userId, tenant: { slug } },
    select: { role: true, tenant: { select: { id: true, slug: true, name: true } } },
  });
}

export const getCurrentAccount = cache(async () => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  const account = await prismaDb.user.findUnique({
    where: { id, passwordHash: { not: null } },
    select: { id: true, fullName: true, email: true, role: true },
  });
  if (!account) return null;

  const { role, ...identity } = account;
  return { ...identity, platformRole: role === 'SUPER_ADMIN' ? role : null };
});
