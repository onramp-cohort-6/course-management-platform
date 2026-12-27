import { expect, test, type Page } from '@playwright/test';
import { PrismaClient, type AcademyRole } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { digestInviteCode, hashPassword } from '../src/server/auth/secrets';

if (existsSync('.env')) process.loadEnvFile();
const db = new PrismaClient();
const password = randomBytes(24).toString('hex');
const slug = 'test-' + randomUUID();
const email = slug + '@example.invalid';
const issuer = 'sa-' + email;
const ip = '2001:db8::' + randomBytes(2).readUInt16BE().toString(16);
const ipKey = 'ip:' + digestInviteCode(new URL('http://[' + ip + ']').hostname);
let tenantId: string;
let createdById: string;

test.use({ extraHTTPHeaders: { 'x-test-ip': ip } });

test.beforeEach(async () => {
  tenantId = (await db.tenant.create({ data: { name: slug, slug } })).id;
  createdById = (await db.user.create({
    data: { email: issuer, fullName: 'Test issuer', role: 'SUPER_ADMIN', passwordHash: await hashPassword(password) },
  })).id;
});

test.afterEach(async () => {
  const invites = await db.inviteCode.findMany({ where: { tenantId }, select: { id: true } });
  await db.verificationLimit.deleteMany({ where: { key: { in: [ipKey, ...invites.map(i => 'invite:' + i.id)] } } });
  await db.inviteCode.deleteMany({ where: { tenantId } });
  await db.academyMembership.deleteMany({ where: { tenantId } });
  await db.user.deleteMany({ where: { email: { endsWith: email } } });
  await db.tenant.delete({ where: { id: tenantId } });
});

test.afterAll(async () => db.$disconnect());

async function invitation(role: AcademyRole, recipientUserId?: string) {
  const code = randomBytes(24).toString('base64url');
  const invite = await db.inviteCode.create({
    data: { tenantId, createdById, role, recipientUserId, codeHash: digestInviteCode(code),
      expiresAt: new Date(Date.now() + 3600000) },
  });
  return { id: invite.id, url: '/signup?invite=' + code };
}

async function message(recipient = email) {
  const file = join(process.env.TEST_MAILBOX!, recipient);
  await expect.poll(() => existsSync(file)).toBe(true);
  const content = readFileSync(file, 'utf8');
  unlinkSync(file);
  return content;
}

async function signIn(page: Page, address: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(address);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/(account|academies|dashboard)$/);
}

async function setPassword(page: Page, button: string) {
  await page.getByLabel('Full name').fill('Test recipient');
  if (button === 'Set password and accept') await page.getByLabel('Email').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button', { name: button }).click();
}

for (const role of ['STUDENT', 'INSTRUCTOR'] as const) {
  test('Pending account joins as ' + role + ' after email verification', async ({ page }) => {
    const user = await db.user.create({ data: { email, fullName: email, role: 'ADMIN', tenantId } });
    const expired = await invitation('ADMIN', user.id);
    await db.inviteCode.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
    const invite = await invitation(role);
    await page.goto(invite.url);
    await expect(page.locator('input[type=password]')).toHaveCount(0);
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Verify email' }).click();
    const code = (await message()).match(/\d{6}/)![0];
    await page.getByRole('button', { name: 'Resend code' }).click();
    await expect(page.locator('p[role=alert]')).toContainText('wait one minute');
    await page.getByLabel(/six-digit/).fill(code);
    await page.getByRole('button', { name: 'Verify email' }).click();
    await setPassword(page, 'Set password and join');
    await expect(page).toHaveURL(/login\?created=1/);
    await signIn(page, email);
    expect(await db.academyMembership.findFirst({ where: { tenantId, userId: user.id } })).toMatchObject({ role });
  });
}

test('Existing member cannot receive or accept an Admin invitation', async ({ page, browser }) => {
  const user = await db.user.create({ data: {
    email, fullName: email, role: 'STUDENT', tenantId, passwordHash: await hashPassword(password),
  } });
  const invite = await invitation('ADMIN', user.id);
  await db.academyMembership.create({ data: { tenantId, userId: user.id, role: 'STUDENT' } });
  await signIn(page, email);
  await page.goto(invite.url);
  await page.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(page.locator('p[role=alert]')).toContainText('already belong');
  expect(await db.inviteCode.findUnique({ where: { id: invite.id } })).toMatchObject({ usedAt: null });
  expect(await db.academyMembership.findFirst({ where: { tenantId, userId: user.id } })).toMatchObject({ role: 'STUDENT' });

  const admin = await browser.newPage();
  await signIn(admin, issuer);
  await admin.goto('/academies/' + slug + '/invite');
  await admin.getByLabel('Admin email').fill(email);
  await admin.getByRole('button', { name: 'Create invitation' }).click();
  await expect(admin.locator('p[role=alert]')).toContainText('already belongs');
  expect(await db.inviteCode.count({ where: { tenantId } })).toBe(1);
  await admin.close();
});

for (const decision of ['approved', 'declined'] as const) {
  test('An expired Admin invitation request is ' + decision, async ({ page, browser }) => {
    const user = await db.user.create({ data: { email, fullName: email, tenantId, role: 'ADMIN' } });
    const invite = await invitation('ADMIN', user.id);
    await page.goto(invite.url);
    await expect(page.locator('input[name=password]')).toBeVisible();
    await db.inviteCode.update({ where: { id: invite.id }, data: { expiresAt: new Date(0) } });
    await setPassword(page, 'Set password and accept');
    await expect(page.getByRole('heading', { name: 'Admin invitation expired' })).toBeVisible();
    expect(await db.user.findUnique({ where: { id: user.id } })).toMatchObject({ passwordHash: null });
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await page.getByLabel(/six-digit/).fill((await message()).match(/\d{6}/)![0]);
    await page.getByRole('button', { name: 'Verify and request invitation' }).click();
    await expect(page.locator('p[role=status]')).toContainText('awaiting Super Admin approval');
    expect(await message(issuer)).toContain('requested a new Admin invitation');

    const admin = await browser.newPage();
    await signIn(admin, issuer);
    await admin.goto('/academies/' + slug);
    if (decision === 'declined') {
      await admin.getByRole('button', { name: 'Decline' }).click();
      await expect(admin.getByText('Declined', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Check request status' }).click();
      await expect(page.locator('p[role=status]')).toContainText('declined');
      await expect(page.getByRole('button', { name: 'Send verification code' })).toHaveCount(0);
      expect(await db.inviteCode.count({ where: { tenantId } })).toBe(1);
      expect(await db.academyMembership.count({ where: { tenantId } })).toBe(0);
      expect(await db.user.findUnique({ where: { id: user.id } })).toMatchObject({ passwordHash: null });
      await admin.close();
      return;
    }
    await admin.getByRole('button', { name: 'Approve and send new invitation' }).click();
    const replacement = (await message()).match(/href="([^"]+)"/)![1];
    await admin.close();
    await page.getByRole('button', { name: 'Check request status' }).click();
    await expect(page.locator('p[role=status]')).toContainText('approved');
    await page.goto(replacement);
    await setPassword(page, 'Set password and accept');
    await expect(page).toHaveURL(/login\?activated=1/);
    await signIn(page, email);
    expect(await db.academyMembership.findFirst({ where: { tenantId, userId: user.id } })).toMatchObject({ role: 'ADMIN' });
    await page.goto(invite.url);
    await expect(page.getByRole('button', { name: 'Send verification code' })).toHaveCount(0);
  });
}

test('Verification sends are limited per invitation and per IP', async ({ page }) => {
  const invite = await invitation('STUDENT');
  await page.goto(invite.url);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Verify email' }).click();
  await expect(page.getByLabel(/six-digit/)).toBeVisible();
  await message();
  expect(await db.verificationLimit.findUnique({ where: { key: ipKey } })).toMatchObject({ count: 1 });
  await db.verificationLimit.delete({ where: { key: ipKey } });
  await db.verificationLimit.delete({ where: { key: 'invite:' + invite.id } });
  await db.invitationVerification.deleteMany({ where: { inviteId: invite.id } });
  const expiresAt = new Date(Date.now() + 600000);
  for (const key of ['invite:' + invite.id, ipKey]) {
    await db.verificationLimit.create({ data: { key, expiresAt, count: key === ipKey ? 20 : 5 } });
    await page.goto(invite.url);
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.locator('p[role=alert]')).toContainText('Too many verification requests');
    expect(await db.invitationVerification.count({ where: { inviteId: invite.id } })).toBe(0);
    await db.verificationLimit.delete({ where: { key } });
  }
});
