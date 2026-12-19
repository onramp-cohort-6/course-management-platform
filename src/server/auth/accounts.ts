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

export async function createStudentAccount({ fullName, email, password, inviteCode }: SignupInput) {
  const codeHash = digestInviteCode(inviteCode);
  const passwordHash = await hashPassword(password);

  try {
    await prismaDb.$transaction(async (transaction) => {
      const now = new Date();
      const invite = await transaction.inviteCode.update({
        where: { codeHash, role: 'STUDENT', usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
        select: { tenantId: true },
      });

      await transaction.user.create({
        data: { fullName, email, passwordHash, tenantId: invite.tenantId, role: 'STUDENT' },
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

export async function getCurrentAccount() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  return prismaDb.user.findUnique({
    where: { id },
    select: { fullName: true, email: true, role: true, tenant: { select: { name: true } } },
  });
}
