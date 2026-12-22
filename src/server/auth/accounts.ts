import { Prisma, type UserRole } from '@prisma/client';
import { prismaDb } from 'prisma/prismaDb';
import { auth } from './config';
import { digestInviteCode, hashPassword } from './secrets';

type SignupInput = { fullName: string; email: string; password: string; inviteCode: string };

export const accountRoleLabels = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  INSTRUCTOR: 'Instructor',
  STUDENT: 'Student',
} satisfies Record<UserRole, string>;

export async function createInvitedAccount({ fullName, email, password, inviteCode }: SignupInput) {
  const passwordHash = await hashPassword(password);

  try {
    await prismaDb.$transaction(async (transaction) => {
      const invite = await claimInvitation(transaction, inviteCode);

      await transaction.user.create({
        data: {
          fullName,
          email,
          passwordHash,
          tenantId: invite.tenantId,
          role: invite.role,
          memberships: { create: { tenantId: invite.tenantId, role: invite.role } },
        },
      });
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
    expiresAt: { gt: now },
  } satisfies Prisma.InviteCodeWhereUniqueInput;
}

function invitationRecipient(userId?: string) {
  return userId
    ? { OR: [{ recipientUserId: userId }, { recipientUserId: null }] }
    : { recipientUserId: null };
}

function claimInvitation(transaction: Prisma.TransactionClient, code: string, userId?: string) {
  const now = new Date();
  return transaction.inviteCode.update({
    where: {
      ...availableInvitation(code, now),
      ...invitationRecipient(userId),
    },
    data: { usedAt: now },
    select: { tenantId: true, role: true, tenant: { select: { slug: true } } },
  });
}

export function findAvailableInvitation(code: string, account: { id: string }) {
  return prismaDb.inviteCode.findUnique({
    where: {
      ...availableInvitation(code, new Date()),
      ...invitationRecipient(account.id),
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
      return { slug: invite.tenant.slug, alreadyMember: result.count === 0 };
    });
  } catch (error) {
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
    await prismaDb.$transaction(async (transaction) => {
      const now = new Date();
      const invite = await transaction.inviteCode.update({
        where: { ...availableInvitation(inviteCode, now), role: 'ADMIN', recipientUser: { is: { email, passwordHash: null } } },
        data: { usedAt: now },
        select: { recipientUserId: true, tenantId: true },
      });
      const userId = invite.recipientUserId;
      if (!userId) throw new Error('Admin activation requires a linked account.');
      // An account can have several invites. Only the first activation may set its password.
      await transaction.user.update({
        where: { id: userId, passwordHash: null },
        data: { fullName, passwordHash },
      });
      await transaction.academyMembership.createMany({
        data: { userId, tenantId: invite.tenantId, role: 'ADMIN' },
        skipDuplicates: true,
      });
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return false;
    throw error;
  }
}

export function listAccountMemberships(userId: string) {
  return prismaDb.academyMembership.findMany({
    where: { userId },
    orderBy: [{ tenant: { name: 'asc' } }, { tenant: { slug: 'asc' } }],
    select: { role: true, tenant: { select: { name: true, slug: true } } },
  });
}

export function findAcademyMembership(userId: string, slug: string) {
  return prismaDb.academyMembership.findFirst({
    where: { userId, tenant: { slug } },
    select: { role: true },
  });
}

export async function getCurrentAccount() {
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
}
