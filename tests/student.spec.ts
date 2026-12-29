import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { hashPassword } from '../src/server/auth/secrets';

if (existsSync('.env')) process.loadEnvFile();
const db = new PrismaClient();
const password = randomBytes(24).toString('hex');
const slug = 'test-' + randomUUID();
const otherSlug = 'other-' + slug;
const email = slug + '@example.invalid';
let tenantId: string;
let otherTenantId: string;
let otherCourseId: string;

test.beforeEach(async () => {
  tenantId = (await db.tenant.create({ data: { name: 'Test Academy', slug } })).id;
  otherTenantId = (await db.tenant.create({ data: { name: 'Other Academy', slug: otherSlug } })).id;
  await db.user.create({
    data: {
      email, fullName: 'Test Student', role: 'STUDENT', tenantId, passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role: 'STUDENT' } },
    },
  });
  const lessons = (prefix: string) => ({
    create: [{
      title: 'Basics', position: 0,
      lessons: { create: [
        { title: `${prefix} first lesson`, content: 'First lesson text.', position: 0, status: 'PUBLISHED' as const,
          materials: { create: { title: 'Class notes', kind: 'TEXT' as const, textContent: 'Notes for the first lesson.' } } },
        { title: `${prefix} second lesson`, content: 'Second lesson text.', position: 1, status: 'PUBLISHED' as const },
      ] },
    }],
  });
  await db.course.create({ data: { tenantId, courseCode: 'TEST101', title: 'Test Course', status: 'PUBLISHED', modules: lessons('Test') } });
  await db.course.create({ data: { tenantId, courseCode: 'DRAFT101', title: 'Draft Course', status: 'DRAFT', modules: lessons('Draft') } });
  otherCourseId = (await db.course.create({
    data: { tenantId: otherTenantId, courseCode: 'OTHER101', title: 'Other Course', status: 'PUBLISHED', modules: lessons('Other') },
  })).id;
});

test.afterEach(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.course.deleteMany({ where: { tenantId: { in: [tenantId, otherTenantId] } } });
  await db.tenant.deleteMany({ where: { id: { in: [tenantId, otherTenantId] } } });
});

test.afterAll(async () => db.$disconnect());

test('Student joins a course by code and tracks progress', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole('link', { name: 'Open my courses' }).click();
  await expect(page.getByText('Your course library is empty')).toBeVisible();

  const join = async (code: string) => {
    await page.getByRole('button', { name: 'Join a course' }).first().click();
    await page.getByLabel('Course code').fill(code);
    await page.getByRole('button', { name: 'Join course' }).click();
  };

  for (const code of ['NOPE', 'DRAFT101', 'OTHER101']) {
    await join(code);
    await expect(page.locator('#join-error')).toContainText('couldn’t find an available course');
    await page.getByRole('button', { name: 'Cancel' }).click();
  }

  await join('test101');
  await expect(page.getByRole('heading', { level: 1, name: 'Test Course' })).toBeVisible();
  await expect(page.getByText('0 of 2')).toBeVisible();

  await page.getByRole('button', { name: 'Class notes' }).click();
  await expect(page.getByText('Notes for the first lesson.')).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();

  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Lesson complete')).toBeVisible();
  await expect(page.getByText('1 of 2')).toBeVisible();

  await page.reload();
  await expect(page.getByText('1 of 2')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Test second lesson' })).toBeVisible();

  await page.getByRole('link', { name: 'My courses' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/learn/${slug}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'My courses' })).toBeVisible();
  await expect(page.getByText('1 of 2 complete')).toBeVisible();
  await expect(page.getByText('UP NEXT')).toBeVisible();

  // Joining again opens the existing enrollment.
  await join('TEST101');
  await expect(page.getByRole('heading', { level: 1, name: 'Test Course' })).toBeVisible();
  expect(await db.enrollment.count({ where: { student: { email } } })).toBe(1);

  await page.getByRole('button', { name: 'Account' }).click();
  await expect(page).toHaveURL(/\/account$/);
  const scope = await db.enrollment.findFirstOrThrow({
    where: { student: { email } }, select: { studentId: true, courseId: true },
  });
  const cancelled = await db.enrollment.update({
    where: { studentId_courseId: scope },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  });
  await page.getByRole('link', { name: 'Open my courses' }).click();
  await expect(page).toHaveURL(new RegExp(`/learn/${slug}$`));
  await page.reload();
  await expect(page.getByText('Your course library is empty')).toBeVisible();
  await join('test101');
  await expect(page.locator('#join-error')).toContainText('Contact an academy admin');
  expect(await db.enrollment.findFirstOrThrow({ where: { student: { email } } })).toEqual(cancelled);
  await page.goto(`/learn/${slug}/${cancelled.courseId}`);
  await expect(page.getByText('This course is unavailable')).toBeVisible();

  // Another academy's course and workspace stay unavailable.
  await page.goto(`/learn/${slug}/${otherCourseId}`);
  await expect(page.getByText('This course is unavailable')).toBeVisible();
  const response = await page.goto(`/learn/${otherSlug}`);
  expect(response?.status()).toBe(404);
});
