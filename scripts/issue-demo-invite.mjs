import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { digestInviteCode, hashPassword } from '../src/server/auth/secrets.ts';

const db = new PrismaClient();
const code = randomBytes(24).toString('base64url');
const slug = 'atlas';
const issuerEmail = 'demo-invite-issuer@course-workspace.invalid';
const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

try {
  const passwordHash = await hashPassword(randomBytes(32).toString('base64url'));

  await db.$transaction(async (transaction) => {
    const tenant = await transaction.tenant.upsert({
      where: { slug },
      update: {},
      create: { slug, name: 'Atlas Academy' },
    });

    const issuer = await transaction.user.upsert({
      where: { email: issuerEmail },
      update: {},
      create: {
        tenantId: tenant.id,
        email: issuerEmail,
        fullName: 'Demo Invite Issuer',
        role: 'ADMIN',
        passwordHash,
        memberships: { create: { tenantId: tenant.id, role: 'ADMIN' } },
      },
    });

    const membership = await transaction.academyMembership.findUnique({
      where: { userId_tenantId: { userId: issuer.id, tenantId: tenant.id } },
      select: { role: true },
    });
    if (membership?.role !== 'ADMIN') {
      throw new Error('The demo invite issuer must be an Atlas Academy admin.');
    }

    await transaction.inviteCode.create({
      data: {
        tenantId: tenant.id,
        createdById: issuer.id,
        role: 'STUDENT',
        codeHash: digestInviteCode(code),
        expiresAt,
      },
    });
  });

  console.log(`Student invite code (expires ${expiresAt.toISOString()}):\n${code}`);
} finally {
  await db.$disconnect();
}
