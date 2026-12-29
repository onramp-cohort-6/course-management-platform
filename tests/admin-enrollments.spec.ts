import type { AcademyRole } from '@prisma/client';
import { expect } from '@playwright/test';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, slug, test } from './academy.fixture';

test('Admin filters courses and opens an academy roster', async ({ tenantId, page }) => {
  async function member(role: AcademyRole, fullName: string) {
    return db.user.create({ data: {
      fullName, email: (role + fullName + email).toLowerCase(), role, tenantId,
      passwordHash: await hashPassword(password),
      memberships: { create: { tenantId, role } },
    } });
  }
  const admin = await member('ADMIN', 'Admin');
  const instructor = await member('INSTRUCTOR', 'Alex');
  const other = await member('INSTRUCTOR', 'Sam');
  const student = await member('STUDENT', 'Riley');
  await db.course.createMany({ data: [
    { tenantId, title: 'Design', courseCode: 'DESIGN', instructorId: instructor.id, status: 'PUBLISHED' },
    { tenantId, title: 'Writing', courseCode: 'WRITING', instructorId: instructor.id },
    { tenantId, title: 'History', courseCode: 'HISTORY', instructorId: other.id, status: 'PUBLISHED' },
  ] });
  const course = await db.course.findFirstOrThrow({ where: { tenantId, title: 'Design' } });
  const courseModule = await db.module.create({ data: { courseId: course.id, title: 'Basics', position: 0 } });
  const lessons = await Promise.all([0, 1].map(position => db.lesson.create({
    data: { moduleId: courseModule.id, title: 'Lesson ' + position, content: 'Lesson text', position, status: 'PUBLISHED' },
  })));
  const enrollment = { courseId: course.id, studentId: student.id };
  await db.lesson.create({ data: { moduleId: courseModule.id, title: 'Draft', content: 'Draft', position: 2, status: 'DRAFT' } });
  await signIn(page, admin.email);
  await page.getByRole('link', { name: 'Courses' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await page.getByRole('combobox', { name: 'Instructor', exact: true }).selectOption(instructor.id);
  await page.getByLabel('Status').selectOption('PUBLISHED');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name: 'View enrolled students for Design' }).click();
  await page.getByRole('combobox', { name: 'Student' }).selectOption(student.id);
  await page.getByRole('button', { name: 'Enroll student' }).click();
  await expect(page.getByText(student.email)).toBeVisible();
  const row = page.getByRole('listitem').filter({ hasText: student.email });
  await expect(row).toContainText('Not started');
  await expect(row).toContainText('0 of 2 published lessons completed');
  await expect(row.getByText('0%', { exact: true })).toBeVisible();
  await db.lessonProgress.create({ data: { studentId: student.id, lessonId: lessons[0].id } });
  await page.getByRole('button', { name: 'Cancel enrollment' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel enrollment' }).click();
  await expect(page.getByText('Enrolled students (0)')).toBeVisible();
  await expect(row).toContainText('In progress');
  await expect(row).toContainText('50%');
  await page.getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText('Enrolled students (1)')).toBeVisible();
  await expect(row).toContainText('1 of 2 published lessons completed');
  expect(await db.enrollment.findUniqueOrThrow({ where: { studentId_courseId: enrollment } }))
    .toMatchObject({ status: 'ACTIVE', cancelledAt: null });
  expect(await db.lessonProgress.count({ where: { studentId: student.id, lessonId: lessons[0].id } })).toBe(1);
  await page.getByRole('button', { name: 'Reassign instructor' }).click();
  const assignment = page.getByRole('dialog', { name: 'Reassign instructor' });
  await assignment.getByRole('combobox').selectOption(other.id);
  await assignment.getByRole('button', { name: 'Confirm reassignment' }).click();
  await expect(page.getByText(other.email)).toBeVisible();
  expect(await db.course.findUniqueOrThrow({ where: { id: course.id } }))
    .toMatchObject({ ...course, instructorId: other.id, updatedAt: expect.any(Date) });
  expect(await db.enrollment.findUniqueOrThrow({ where: { studentId_courseId: enrollment } }))
    .toMatchObject({ status: 'ACTIVE', cancelledAt: null });
  expect(await db.lessonProgress.count({ where: { studentId: student.id, lessonId: lessons[0].id } })).toBe(1);
  await page.getByRole('link', { name: 'Back to courses' }).click();
  const design = page.getByRole('row').filter({ hasText: 'Design' });
  await expect(design.getByRole('cell').last()).toHaveText('0');
  await db.lessonProgress.create({ data: { studentId: student.id, lessonId: lessons[1].id } });
  await page.reload();
  await expect(design.getByRole('cell').last()).toHaveText('1');
  await page.getByRole('link', { name: 'View enrolled students for Design' }).click();
  await expect(row).toContainText('Completed');
  await expect(row).toContainText('100%');
  await expect(row).toContainText('2 of 2 published lessons completed');
  await page.goto('/dashboard');
  await expect(page.locator('main dd')).toHaveText(['3', '2', '1', '1']);
  await db.enrollment.update({
    where: { studentId_courseId: enrollment }, data: { status: 'CANCELLED', cancelledAt: new Date() },
  });
  await page.reload();
  await expect(page.locator('main dd')).toHaveText(['3', '2', '0', '0']);
  await page.getByRole('link', { name: 'Courses' }).click();
  await expect(design.getByRole('cell').last()).toHaveText('0');
  await page.getByRole('link', { name: 'View enrolled students for Writing' }).click();
  await expect(page.getByRole('button', { name: 'Enroll student' })).toHaveCount(0);

  const foreign = await db.tenant.create({ data: { name: 'Other', slug: 'other-' + slug } });
  try {
    await db.academyMembership.create({ data: { tenantId: foreign.id, userId: other.id, role: 'INSTRUCTOR' } });
    const hidden = await db.course.create({ data: { tenantId: foreign.id, title: 'Private', courseCode: 'PRIVATE', instructorId: other.id } });
    await page.goto('/dashboard/courses/' + hidden.id);
    await expect(page.getByText('Private', { exact: true })).toHaveCount(0);
    await expect(page.getByText('404', { exact: true })).toBeVisible();
  } finally {
    await db.course.deleteMany({ where: { tenantId: foreign.id } });
    await db.academyMembership.deleteMany({ where: { tenantId: foreign.id } });
    await db.tenant.delete({ where: { id: foreign.id } });
  }
});
