import { expect, test as base, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { digestInviteCode } from '../src/server/auth/secrets';

if (existsSync('.env')) process.loadEnvFile();
export const db = new PrismaClient();
export const password = randomBytes(24).toString('hex');
export const slug = 'test-' + randomUUID();
export const email = slug + '@example.invalid';
export const issuer = 'sa-' + email;
const ip = '2001:db8::' + randomBytes(2).readUInt16BE().toString(16);
export const ipKey = 'ip:' + digestInviteCode(new URL('http://[' + ip + ']').hostname);

export const test = base.extend<{ tenantId: string }>({
  extraHTTPHeaders: { 'x-test-ip': ip },
  tenantId: async ({}, runTest) => {
    const { id: tenantId } = await db.tenant.create({ data: { name: slug, slug } });
    try {
      await runTest(tenantId);
    } finally {
      const invites = await db.inviteCode.findMany({ where: { tenantId }, select: { id: true } });
      await db.verificationLimit.deleteMany({ where: { key: { in: [ipKey, ...invites.map(i => 'invite:' + i.id)] } } });
      await db.inviteCode.deleteMany({ where: { tenantId } });
      await db.course.deleteMany({ where: { tenantId } });
      await db.academyMembership.deleteMany({ where: { tenantId } });
      await db.user.deleteMany({ where: { email: { endsWith: email } } });
      await db.tenant.delete({ where: { id: tenantId } });
    }
  },
});

test.afterAll(async () => db.$disconnect());

export async function signIn(page: Page, address: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(address);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/(account|academies|dashboard)$/);
}
