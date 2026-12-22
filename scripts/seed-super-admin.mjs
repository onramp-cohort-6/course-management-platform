import { Prisma, PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/server/auth/secrets.ts';

const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)) {
  throw new Error('The Super Admin seed requires a local PostgreSQL database.');
}

const db = new PrismaClient();
const email = 'superadmin@course.com';
const password = 'superadmin123';

try {
  await db.user.create({
    data: {
      email,
      fullName: 'Local Super Admin',
      role: 'SUPER_ADMIN',
      passwordHash: await hashPassword(password),
    },
  });
  console.log(`Local Super Admin created\nEmail: ${email}\nPassword: ${password}`);
} catch (error) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;

  const existing = await db.user.findUnique({
    where: { email },
    select: { role: true, tenantId: true },
  });
  if (existing?.role !== 'SUPER_ADMIN' || existing.tenantId !== null) {
    throw new Error(`The seed email ${email} is already in use.`);
  }
  console.log(`Local Super Admin already exists: ${email}. Use the password from the first run.`);
} finally {
  await db.$disconnect();
}
