import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, slug, test } from './academy.fixture';

test('instructor publishing preserves drafts and uses shared course limits', async ({ tenantId, page, browser }) => {
  const teacher = await db.user.create({ data: {
    email: 'teacher-' + email, fullName: 'Teacher', tenantId, role: 'INSTRUCTOR',
    passwordHash: await hashPassword(password),
    memberships: { create: { tenantId, role: 'INSTRUCTOR' } },
  } });
  const other = await db.user.create({ data: {
    email: 'other-' + email, fullName: 'Other', tenantId, role: 'INSTRUCTOR',
    passwordHash: await hashPassword(password),
    memberships: { create: { tenantId, role: 'INSTRUCTOR' } },
  } });
  const title = 'T'.repeat(200);
  const description = 'D'.repeat(4000);
  const course = await db.course.create({ data: {
    tenantId, instructorId: teacher.id, title, description,
    courseCode: 'review-' + slug, status: 'DRAFT',
  } });
  await signIn(page, teacher.email);
  await page.getByRole('link', { name: 'Teaching courses' }).click();
  await page.getByRole('main').getByRole('link').filter({ hasText: title }).click();
  await expect(page.getByLabel('Course title')).toHaveValue(title);
  await expect(page.getByLabel('Description')).toHaveValue(description);
  const scope = { academy: slug, courseId: course.id };
  const call = (path: string, fields: object = {}) => page.request.post('/api/trpc/instructorCourses.' + path, {
    data: { json: { ...scope, ...fields } },
  });
  await page.getByRole('button', { name: 'Save details' }).click();
  await expect(page.getByText('Course details saved.')).toBeVisible();
  expect((await call('save', { title: title + 'x', description, publish: false })).status()).toBe(400);
  expect((await call('save', { title, description: description + 'x', publish: false })).status()).toBe(400);
  expect((await call('create', { title: title + 'x', description })).status()).toBe(400);
  await page.getByRole('button', { name: 'Add module' }).click();
  await page.getByLabel('Module title').fill('Basics');
  await page.getByRole('dialog').getByRole('button', { name: 'Add module' }).click();
  await expect(page.getByText('Module added.')).toBeVisible();
  async function addLesson(name: string) {
    await page.getByRole('button', { name: 'Add lesson' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Lesson title').fill(name);
    await dialog.getByLabel('Lesson text').fill('Content');
    await dialog.getByRole('button', { name: 'Add lesson' }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
  await addLesson('First lesson');
  await addLesson('Unpublished lesson');
  const first = await db.lesson.findFirstOrThrow({ where: { title: 'First lesson', module: { courseId: course.id } } });
  expect(first.status).toBe('DRAFT');
  await expect(page.getByRole('button', { name: 'Publish course' })).toBeDisabled();
  expect((await call('save', { title, description, publish: true })).status()).toBe(400);
  const outsider = await browser.newPage();
  try {
    await signIn(outsider, other.email);
    const forbidden = await outsider.request.post('/api/trpc/instructorCourses.publishLesson', {
      data: { json: { ...scope, lessonId: first.id } },
    });
    expect(forbidden.status()).toBe(404);
  } finally { await outsider.close(); }
  await page.getByText('First lesson', { exact: true }).click();
  await page.getByRole('button', { name: 'Publish lesson' }).click();
  await expect(page.getByText('Lesson published.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish course' })).toBeEnabled();
  await page.getByRole('button', { name: 'Publish course' }).click();
  await expect(page.getByText('Course published.')).toBeVisible();
  expect((await db.course.findUniqueOrThrow({ where: { id: course.id } })).status).toBe('PUBLISHED');
  expect((await db.lesson.findUniqueOrThrow({ where: { id: first.id } })).status).toBe('PUBLISHED');
  expect((await db.lesson.findFirstOrThrow({ where: { title: 'Unpublished lesson', module: { courseId: course.id } } })).status).toBe('DRAFT');
  await addLesson('After course publication');
  expect((await db.lesson.findFirstOrThrow({ where: { title: 'After course publication', module: { courseId: course.id } } })).status).toBe('DRAFT');
  await page.reload();
  await expect(page.getByText('After course publication', { exact: true })).toBeVisible();
  await page.getByText('After course publication', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Publish lesson' })).toBeVisible();
});
