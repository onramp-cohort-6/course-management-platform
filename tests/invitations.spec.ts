import { expect, type Page } from '@playwright/test';
import { hashPassword, digestInviteCode } from '../src/server/auth/secrets';
import type { AcademyRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { db, email, ipKey, issuer, password, signIn, slug, test } from './academy.fixture';

let createdById: string;

test.beforeEach(async () => {
  createdById = (await db.user.create({
    data: { email: issuer, fullName: 'Test issuer', role: 'SUPER_ADMIN', passwordHash: await hashPassword(password) },
  })).id;
});

async function invitation(tenantId: string, role: AcademyRole, recipientUserId?: string) {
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

async function setPassword(page: Page, button: string) {
  await page.getByLabel('Full name').fill('Test recipient');
  if (button === 'Set password and accept') await page.getByLabel('Email').fill(email);
  await page.locator('input[name=password]').fill(password);
  await page.getByRole('button', { name: button }).click();
}

for (const role of ['ADMIN', 'STUDENT', 'INSTRUCTOR'] as const) {
  test('Academy Admin resends and revokes a ' + role + ' invitation', async ({ tenantId, page, browser }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const admin = await db.user.create({
      data: {
        email: 'admin-' + email, fullName: 'Test Admin', role: 'ADMIN', tenantId,
        passwordHash: await hashPassword(password),
        memberships: { create: { tenantId, role: 'ADMIN' } },
      },
    });
    await signIn(page, admin.email);
    const label = role === 'ADMIN' ? 'Admin' : role === 'INSTRUCTOR' ? 'Instructor' : 'Student';
    await page.getByRole('link', { name: label + 's' }).first().click();
    await page.getByRole('button', { name: 'Add ' + label }).click();
    await page.getByLabel(label + ' email').fill(admin.email);
    await page.getByRole('button', { name: 'Invite ' + label }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('already belongs');
    const errorToast = page.getByRole('dialog').getByRole('alert');
    expect((await errorToast.boundingBox())!.y).toBeGreaterThan(700);
    await expect(page.getByRole('button', { name: 'Dismiss notification' })).toHaveText('Dismiss');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveCount(0);
    await page.getByLabel(label + ' email').fill(email);
    await page.getByRole('button', { name: 'Invite ' + label }).click();
    const original = await message();
    await expect(page.getByRole('status').filter({ hasText: 'Invitation sent' })).toHaveText('Invitation sent to ' + email + '.');
    await page.getByRole('button', { name: 'Dismiss notification' }).click();
    const resend = page.getByRole('button', { name: 'Resend invitation to ' + email });
    await resend.click();
    expect(await message()).toBe(original);
    await expect(page.getByText('Invitation resent to ' + email + '.')).toBeVisible();

    const invite = await db.inviteCode.findFirstOrThrow({ where: { tenantId, role } });
    await db.inviteCode.update({ where: { id: invite.id }, data: { expiresAt: new Date(0) } });
    await page.reload();
    await expect(page.getByRole('cell', { name: 'Expired' })).toBeVisible();
    await resend.click();
    const replacement = await message();
    expect(replacement).not.toBe(original);
    await expect(page.getByRole('cell', { name: 'Pending' })).toBeVisible();
    expect(await db.inviteCode.count({ where: { tenantId, role, revokedAt: null } })).toBe(1);

    const revoke = page.getByRole('button', { name: 'Revoke invitation to ' + email });
    const dialog = page.getByRole('dialog', { name: 'Revoke invitation?' });
    await revoke.click();
    await expect(dialog).toContainText(email);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(revoke).toBeVisible();
    await revoke.click();
    await dialog.getByRole('button', { name: 'Revoke invitation' }).click();
    await expect(page.getByText('Invitation to ' + email + ' revoked.')).toBeVisible();
    await expect(revoke).toHaveCount(0);
    expect(await db.inviteCode.count({ where: { tenantId, role, revokedAt: null } })).toBe(0);

    const recipient = await browser.newPage();
    await recipient.goto(replacement.match(/href="([^"]+)"/)![1]);
    await expect(recipient.getByText('This invitation is unavailable.', { exact: false })).toBeVisible();
    await recipient.close();
  });

}

for (const role of ['STUDENT', 'INSTRUCTOR'] as const) {
  test('Bulk invitations for ' + role, async ({ tenantId, page }) => {
    const admin = await db.user.create({ data: {
      email: 'admin-' + email, fullName: 'Admin', role: 'ADMIN', tenantId,
      passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role: 'ADMIN' } },
    } });
    await signIn(page, admin.email);
    await page.getByRole('link', { name: role === 'INSTRUCTOR' ? 'Instructors' : 'Students' }).first().click();
    await page.getByRole('button', { name: 'Bulk add' }).click();
    const file = {
      name: 'members.csv', mimeType: 'text/csv',
      buffer: Buffer.from(['email', email, email.toUpperCase(), 'invalid', admin.email].join('\r\n')),
    };
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('CSV file').setInputFiles(file);
    await expect(dialog).toContainText('Duplicate in file');
    await dialog.getByRole('button', { name: 'Send invitations' }).click();
    await expect(dialog).toContainText('Already a member');
    await expect(dialog).toContainText('Invalid email');
    await message();
    const invite = await db.inviteCode.findFirstOrThrow({ where: { tenantId, role } });
    await dialog.getByLabel('CSV file').setInputFiles(file);
    await dialog.getByRole('button', { name: 'Send invitations' }).click();
    await expect(dialog).toContainText('Already invited');
    expect(await db.inviteCode.findMany({ where: { tenantId, role } })).toEqual([invite]);
  });

  test('Email invitation creates a ' + role + ' account without a verification code', async ({ tenantId, page }) => {
    const user = await db.user.create({ data: { email, fullName: email, role, tenantId } });
    const invite = await invitation(tenantId, role, user.id);
    await page.goto(invite.url);
    const address = page.getByLabel('Email');
    await expect(address).toHaveValue(email);
    await expect(address).not.toBeEditable();
    await expect(page.getByLabel(/six-digit|Invite code/)).toHaveCount(0);
    await page.getByLabel('Full name').fill('Test recipient');
    await page.locator('input[name=password]').fill(password);
    await address.evaluate(input => { (input as HTMLInputElement).value = 'other@example.invalid'; });
    await page.getByRole('button', { name: 'Set password and join' }).click();
    await expect(page.locator('p[role=alert]')).toContainText('invalid for this email');
    await page.reload();
    await setPassword(page, 'Set password and join');
    await expect(page).toHaveURL(/login\?created=1/);
    expect(await db.academyMembership.findFirst({ where: { tenantId, userId: user.id } })).toMatchObject({ role });
    expect(await db.invitationVerification.count({ where: { inviteId: invite.id } })).toBe(0);
    await page.goto(invite.url);
    await expect(page.getByText('This invitation is unavailable.', { exact: false })).toBeVisible();
  });

  test('Pending account joins as ' + role + ' after email verification', async ({ tenantId, page }) => {
    const user = await db.user.create({ data: { email, fullName: email, role: 'ADMIN', tenantId } });
    const expired = await invitation(tenantId, 'ADMIN', user.id);
    await db.inviteCode.update({ where: { id: expired.id }, data: { expiresAt: new Date(0) } });
    const invite = await invitation(tenantId, role);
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

test('Existing member cannot receive or accept an Admin invitation', async ({ tenantId, page, browser }) => {
  const user = await db.user.create({ data: {
    email, fullName: email, role: 'STUDENT', tenantId, passwordHash: await hashPassword(password),
  } });
  const invite = await invitation(tenantId, 'ADMIN', user.id);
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
  test('An expired Admin invitation request is ' + decision, async ({ tenantId, page, browser }) => {
    const user = await db.user.create({ data: { email, fullName: email, tenantId, role: 'ADMIN' } });
    const invite = await invitation(tenantId, 'ADMIN', user.id);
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

test('Verification sends are limited per invitation and per IP', async ({ tenantId, page }) => {
  const invite = await invitation(tenantId, 'STUDENT');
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
