import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import type { AcademyRole } from '@prisma/client';
import { db, email, password, signIn, test } from './academy.fixture';

test('Admin creates drafts and only the assigned instructor or an Admin can publish', async ({ tenantId, page, browser }) => {
  async function member(role: AcademyRole, name: string) {
    return db.user.create({ data: {
      email: name + email, fullName: name, tenantId, role, passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role } },
    } });
  }
  const admin = await member('ADMIN', 'admin');
  const instructor = await member('INSTRUCTOR', 'alex');
  const other = await member('INSTRUCTOR', 'sam');
  await signIn(page, admin.email);
  await page.getByRole('link', { name: 'Courses' }).click();
  for (const title of ['Design', 'Writing']) {
    await page.getByRole('button', { name: 'Create course' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Course title').fill(title);
    await dialog.getByLabel('Category').fill('Arts');
    await dialog.getByLabel('Description').fill('First draft');
    await dialog.getByRole('combobox').selectOption(instructor.id);
    await dialog.getByRole('button', { name: 'Create draft' }).click();
    await expect(page.getByRole('link', { name: title, exact: true })).toBeVisible();
    const course = await db.course.findFirstOrThrow({ where: { tenantId, title } });
    expect(course).toMatchObject({ status: 'DRAFT', instructorId: instructor.id, category: 'Arts', description: 'First draft' });
    await page.getByRole('link', { name: title, exact: true }).click();
    await expect(page.getByRole('button', { name: 'Publish course' })).toBeDisabled();
    await page.getByRole('button', { name: 'Add module' }).click();
    await dialog.getByLabel('Module title').fill('Basics');
    await dialog.getByRole('button', { name: 'Add module' }).click();
    await page.getByRole('button', { name: 'Add lesson' }).click();
    await dialog.getByLabel('Lesson title').fill('First lesson');
    await dialog.getByLabel('Lesson text').fill('Lesson content');
    await dialog.getByRole('button', { name: 'Add lesson' }).click();
    await expect(page.getByText('First lesson', { exact: true })).toBeVisible();
    await page.reload();
    await page.getByText('First lesson', { exact: true }).click();
    await expect(page.getByText('Lesson content')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish course' })).toBeDisabled();
    await page.getByRole('button', { name: 'Publish lesson' }).click();
    await expect(page.getByRole('button', { name: 'Publish course' })).toBeEnabled();
    if (title === 'Design') {
      await page.getByRole('button', { name: 'Publish course' }).click();
      await expect(page.getByText('Published · Course code ' + course.courseCode)).toBeVisible();
      await page.getByRole('link', { name: 'Back to courses' }).click();
    }
  }
  const teacher = await browser.newPage();
  await signIn(teacher, other.email);
  await expect(teacher.getByText('No courses assigned yet.')).toBeVisible();
  const draft = await db.course.findFirstOrThrow({ where: { tenantId, title: 'Writing' } });
  const scope = { tenantId, courseId: draft.id };
  const attempt = (path: string, fields = {}) => teacher.request.post('/api/trpc/' + path, {
    data: { json: { ...scope, ...fields } },
  });
  expect((await attempt('courses.publish')).status()).toBe(409);
  expect((await attempt('courseContent.add', { title: 'Unauthorized module', moduleId: null })).status()).toBe(403);
  expect((await attempt('enrollments.change', { studentId: other.id, action: 'enroll' })).status()).toBe(403);
  expect((await attempt('courses.reassign', { currentId: instructor.id, nextId: other.id })).status()).toBe(403);
  expect(await db.course.findUniqueOrThrow({ where: { id: draft.id } }))
    .toMatchObject({ status: 'DRAFT', instructorId: instructor.id });
  await teacher.close();
  const assigned = await browser.newPage();
  await signIn(assigned, instructor.email);
  await assigned.getByRole('button', { name: 'Publish course' }).click();
  await expect(assigned.getByText(/Published · Course code/)).toHaveCount(2);
  await assigned.close();
  expect(await db.course.count({ where: { tenantId, status: 'PUBLISHED' } })).toBe(2);
});
