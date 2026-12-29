import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { randomUUID } from 'node:crypto';
import { db, email, password, signIn, slug, test } from './academy.fixture';

test('Admin tRPC checks academy scope and current membership for dashboard, invitations and settings', async ({ tenantId, page }) => {
  const admin = await db.user.create({
    data: {
      email: 'admin-' + email, fullName: 'Test Admin', role: 'ADMIN', tenantId,
      passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role: 'ADMIN' } },
    },
  });
  const counts = (id: string) => page.request.get('/api/trpc/dashboard.counts', {
    params: { input: JSON.stringify({ json: { tenantId: id } }) },
  });
  const send = (id: string) => page.request.post('/api/trpc/invitations.send', {
    data: { json: { tenantId: id, role: 'STUDENT', email } },
  });

  const save = (id: string) => page.request.post('/api/trpc/academySettings.update', {
    multipart: { tenantId: id, name: 'Unauthorized change', primaryColor: '#123456' },
  });

  expect((await save(tenantId)).status()).toBe(401);
  expect((await counts(tenantId)).status()).toBe(401);
  await signIn(page, admin.email);
  const response = await counts(tenantId);
  expect(response.status()).toBe(200);
  expect((await response.json()).result.data.json).toEqual({
    ADMIN: { members: 1, invitations: 0 },
    STUDENT: { members: 0, invitations: 0 },
    INSTRUCTOR: { members: 0, invitations: 0 },
    totalCourses: 0, publishedCourses: 0, enrollments: 0, completions: 0, pendingInvitations: 0,
  });
  const staleTenantId = randomUUID();
  expect((await counts(staleTenantId)).status()).toBe(403);
  expect((await save(staleTenantId)).status()).toBe(403);
  const invalid = await page.request.post('/api/trpc/academySettings.update', {
    multipart: {
      tenantId, name: 'Invalid logo', primaryColor: '#123456',
      logo: { name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('invalid') },
    },
  });
  expect(invalid.status()).toBe(400);
  expect((await send(staleTenantId)).status()).toBe(403);

  await db.academyMembership.updateMany({ where: { tenantId, userId: admin.id }, data: { role: 'STUDENT' } });
  expect((await counts(tenantId)).status()).toBe(403);
  expect((await send(tenantId)).status()).toBe(403);
  expect((await save(tenantId)).status()).toBe(403);
  expect((await db.tenant.findUniqueOrThrow({ where: { id: tenantId } })).name).toBe(slug);
  expect(await db.inviteCode.count({ where: { tenantId } })).toBe(0);
});

test('Admin switches academies without a URL override', async ({ page, tenantId }) => {
  const second = await db.tenant.create({ data: { name: 'Second academy', slug: 'second-' + slug } });
  try {
    await db.user.create({ data: {
      email, fullName: 'Admin', tenantId, role: 'ADMIN', passwordHash: await hashPassword(password),
      memberships: { create: [{ tenantId, role: 'ADMIN' }, { tenantId: second.id, role: 'ADMIN' }] },
    } });
    await signIn(page, email);
    await page.getByRole('button', { name: /Second academy/ }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('aside')).toContainText(second.name);
    await page.goto('/account?academy=' + slug);
    await expect(page.locator('dd').filter({ hasText: second.name })).toBeVisible();
    await page.getByRole('button', { name: new RegExp(slug) }).click();
    await expect(page.locator('aside')).toContainText(slug);
  } finally {
    await db.academyMembership.deleteMany({ where: { tenantId: second.id } });
    await db.tenant.delete({ where: { id: second.id } });
  }
});
