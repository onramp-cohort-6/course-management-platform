import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, test } from './academy.fixture';

test('Academy Admin saves branding and keeps the existing logo', async ({ tenantId, page }) => {
  const logoUrl = 'https://example.invalid/logo.png';
  await db.tenant.update({ where: { id: tenantId }, data: { logoUrl } });
  const admin = await db.user.create({
    data: {
      email, fullName: 'Test Admin', role: 'ADMIN', tenantId,
      passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role: 'ADMIN' } },
    },
  });
  await page.route(logoUrl, route => route.abort());
  await signIn(page, admin.email);
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Academy name').fill('New academy name');
  await page.getByLabel('Primary color').fill('#145638');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(async () => (await db.tenant.findUniqueOrThrow({ where: { id: tenantId } })).name).toBe('New academy name');
  await expect(page.locator('aside')).toContainText('New academy name');
  await page.reload();
  await expect(page.getByLabel('Primary color')).toHaveValue('#145638');
  await expect(page.locator('aside img')).toHaveAttribute('src', logoUrl);
  const color = await page.getByRole('button', { name: 'Save changes' }).evaluate(button => {
    const context = document.createElement('canvas').getContext('2d')!;
    context.fillStyle = getComputedStyle(button).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data);
  });
  expect(color).toEqual([20, 86, 56, 255]);
  await page.getByRole('button', { name: 'Remove logo' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.locator('aside img')).toHaveCount(0);
  expect(await db.tenant.findUniqueOrThrow({ where: { id: tenantId } })).toMatchObject({
    name: 'New academy name', primaryColor: '#145638', logoUrl: null,
  });
});
