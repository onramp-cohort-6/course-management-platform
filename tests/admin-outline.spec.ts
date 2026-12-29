import { expect, type Locator } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, test } from './academy.fixture';

test('Admin edits and reorders modules and lessons without losing progress or PDFs', async ({ page, tenantId }) => {
  const admin = await db.user.create({ data: {
    email, fullName: 'Admin', tenantId, role: 'ADMIN', passwordHash: await hashPassword(password),
    memberships: { create: { tenantId, role: 'ADMIN' } },
  } });
  const student = await db.user.create({ data: {
    email: 'student-' + email, fullName: 'Student', tenantId, role: 'STUDENT',
    memberships: { create: { tenantId, role: 'STUDENT' } },
  } });
  const course = await db.course.create({ data: {
    title: 'Course outline', courseCode: 'ORDER', tenantId, status: 'PUBLISHED',
    enrollments: { create: { studentId: student.id } },
  } });
  const courseId = course.id;
  const first = await db.module.create({ data: { courseId, title: 'Intro', position: 0 } });
  const second = await db.module.create({ data: { courseId, title: 'Project', position: 1 } });
  const lesson = await db.lesson.create({ data: {
    moduleId: first.id, title: 'Warmup', content: 'Start here', minutes: 5, position: 0, status: 'PUBLISHED',
    progress: { create: { studentId: student.id } },
    materials: { create: { kind: 'PDF', title: 'Warmup.pdf', storageKey: 'lesson-pdfs/test.pdf' } },
  } });
  const other = await db.lesson.create({ data: {
    moduleId: first.id, title: 'Review', content: 'Finish here', minutes: 3, position: 1,
  } });

  await signIn(page, admin.email);
  await page.goto('/dashboard/courses/' + courseId);
  const modules = page.locator('[data-module]');
  const dialog = page.getByRole('dialog');
  const save = dialog.getByRole('button', { name: 'Save changes' });
  await modules.first().getByRole('button', { name: 'Edit module' }).click();
  await expect(dialog.getByLabel('Module title')).toHaveValue('Intro');
  await dialog.getByLabel('Module title').fill('Foundations');
  await save.click();
  await expect(modules.first().locator('h3')).toHaveText('Foundations');
  await page.getByText('Warmup', { exact: true }).click();
  await page.getByRole('button', { name: 'Edit lesson' }).click();
  await expect(dialog.getByLabel('Lesson text')).toHaveValue('Start here');
  await dialog.getByLabel('Lesson title').fill('Practice');
  await dialog.getByLabel('Lesson text').fill('Try this exercise');
  await dialog.getByLabel('Duration in minutes').fill('12');
  await save.click();
  const handle = (name: string) => page.getByRole('button', { name: 'Move ' + name, exact: true });
  const practice = handle('lesson Practice');
  await expect(practice).toBeVisible();
  async function drag(source: Locator, target: Locator) {
    await expect(source).toBeEnabled();
    // Keep both handles away from the automatic scroll zones at the viewport edges.
    const start = await source.boundingBox();
    const end = await target.boundingBox();
    if (start && end) await page.evaluate(mid => window.scrollBy(0, mid - window.innerHeight / 2), (start.y + end.y) / 2);
    await source.dragTo(target, { steps: 10 });
  }
  await drag(practice, handle('lesson Review'));
  await expect(modules.locator('summary span')).toHaveText(['Review', 'Practice']);
  await drag(handle('module Project'), handle('module Foundations'));
  await expect(modules.locator('h3')).toHaveText(['Project', 'Foundations']);
  await drag(practice, handle('module Project'));
  await expect(modules.first().locator('summary span')).toHaveText('Practice');
  await expect(handle('module Project')).toBeEnabled();
  await handle('module Project').press('ArrowDown');
  await expect(modules.locator('h3')).toHaveText(['Foundations', 'Project']);
  await page.reload();
  await expect(modules.first().locator('summary span')).toHaveText('Review');
  await expect(modules.last().locator('summary span')).toHaveText('Practice');
  await page.getByText('Practice', { exact: true }).click();
  await expect(page.getByText('Try this exercise')).toBeVisible();
  await expect(page.getByText('12 min')).toBeVisible();
  await expect(page.getByText('Warmup.pdf')).toBeVisible();
  const stored = await db.lesson.findUniqueOrThrow({
    where: { id: lesson.id }, include: { progress: true, materials: true },
  });
  expect(stored).toMatchObject({ moduleId: second.id, status: 'PUBLISHED', position: 0,
    progress: [{ studentId: student.id }], materials: [{ title: 'Warmup.pdf' }] });

  const stale = await page.request.post('/api/trpc/courseContent.move', {
    data: { json: { tenantId, courseId, itemId: other.id, from: first.id, to: first.id,
      sourceOrder: [lesson.id, other.id], index: 0 } },
  });
  expect(stale.status()).toBe(409);
  await db.course.update({ where: { id: courseId }, data: { status: 'ARCHIVED' } });
  const archived = await page.request.post('/api/trpc/courseContent.edit', {
    data: { json: { tenantId, courseId, kind: 'module', moduleId: first.id, title: 'Blocked' } },
  });
  expect(archived.status()).toBe(409);
});
