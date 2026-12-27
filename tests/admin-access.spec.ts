import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, slug, test } from './academy.fixture';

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
