import { expect } from '@playwright/test';
import { db, email, password, signIn, test } from './academy.fixture';
import { hashPassword } from '../src/server/auth/secrets';

test('Admin confirms deletion and preserves progress even after cancellation', async ({ tenantId, page }) => {
  await db.user.create({ data: {
    email, fullName: 'Admin', tenantId, role: 'ADMIN', passwordHash: await hashPassword(password),
    memberships: { create: { tenantId, role: 'ADMIN' } },
  } });
  const student = await db.user.create({ data: {
    email: 'student-' + email, fullName: 'Student', tenantId, role: 'STUDENT',
    memberships: { create: { tenantId, role: 'STUDENT' } },
  } });
  const course = await db.course.create({ data: {
    title: 'Outline', tenantId, courseCode: 'CONTENT', status: 'PUBLISHED',
    enrollments: { create: { studentId: student.id } },
  } });
  const courseId = course.id;
  const first = await db.module.create({ data: { courseId, position: 0, title: 'Intro' } });
  const second = await db.module.create({ data: { courseId, position: 1, title: 'Exercises' } });
  async function lesson(moduleId: string, position: number, title: string) {
    return db.lesson.create({ data: { moduleId, position, title, content: title, status: 'PUBLISHED' } });
  }
  const keep = await lesson(first.id, 0, 'Basics');
  const remove = await lesson(second.id, 0, 'Example');
  const extra = await lesson(second.id, 1, 'More');
  await signIn(page, email);
  await page.goto('/dashboard/courses/' + courseId);
  const dialog = page.getByRole('dialog');
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const intro = page.locator('[data-module]').first();
  const exercises = page.locator('[data-module]').last();
  const removeLesson = (id: string) => page.locator('[data-lesson="' + id + '"]').getByRole('button', { name: 'Delete lesson' });
  await intro.locator('summary').click();
  await removeLesson(keep.id).click();
  await expect(dialog).toContainText('Basics');
  await button('Cancel').click();
  await expect(intro.locator('summary')).toContainText('Basics');

  // A student completes the lesson after the Admin has opened the confirmation.
  await removeLesson(keep.id).click();
  await db.lessonProgress.create({ data: { lessonId: keep.id, studentId: student.id } });
  await button('Delete lesson').click();
  await expect(dialog).toContainText('Student progress has been recorded');
  await button('Close').click();
  await db.enrollment.updateMany({ where: { courseId }, data: { status: 'CANCELLED' } });
  await page.reload();
  await intro.getByRole('button', { name: 'Delete module' }).click();
  await expect(dialog).toContainText('preserve their progress');
  await expect(dialog).toContainText('Basics');
  await expect(button('Delete module')).toHaveCount(0);
  await button('Close').click();

  const request = (moduleId: string, lessonIds: string[]) => page.request.post('/api/trpc/courseContent.delete', {
    data: { json: { tenantId, courseId, moduleId, target: { kind: 'module', lessonIds } } },
  });
  expect((await request(first.id, [keep.id])).status()).toBe(409);
  expect((await request(second.id, [extra.id])).status()).toBe(409);

  await exercises.locator('summary').first().click();
  await removeLesson(remove.id).click();
  await button('Delete lesson').click();
  await expect(exercises.locator('summary')).toHaveCount(1);
  await exercises.getByRole('button', { name: 'Delete module' }).click();
  await expect(dialog).toContainText('1 lesson');
  await button('Delete module').click();
  await expect(page.locator('[data-module]')).toHaveCount(1);
  expect(await db.lesson.count({ where: { module: { courseId } } })).toBe(1);
  expect(await db.lessonProgress.count({ where: { lessonId: keep.id } })).toBe(1);
});
