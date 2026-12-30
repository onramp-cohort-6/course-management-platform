import { expect } from '@playwright/test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { hashPassword } from '../src/server/auth/secrets';
import { db, email, password, signIn, slug, test } from './academy.fixture';

test('Admin edits a course and controls lesson PDF access', async ({ tenantId, page, browser }) => {
  const objects = new Map<string, Buffer>();
  const storage = createServer(async (req, res) => {
    const key = req.url!.split('?')[0];
    if (req.method === 'PUT') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      objects.set(key, Buffer.concat(chunks));
      res.end();
    } else if (req.method === 'DELETE') {
      objects.delete(key);
      res.writeHead(204).end();
    } else if (objects.has(key)) {
      res.end(objects.get(key));
    } else {
      res.writeHead(404).end();
    }
  });
  storage.listen(3125, '127.0.0.1');
  await once(storage, 'listening');
  const learner = await browser.newPage();
  try {
    const passwordHash = await hashPassword(password);
    async function member(role: 'ADMIN' | 'STUDENT') {
      return db.user.create({ data: {
        email: role.toLowerCase() + email, fullName: role, role, tenantId, passwordHash,
        memberships: { create: { tenantId, role } },
      } });
    }
    const admin = await member('ADMIN');
    const student = await member('STUDENT');
    const course = await db.course.create({ data: {
      tenantId, courseCode: 'PDF101', title: 'PDF course', status: 'PUBLISHED',
      modules: { create: { title: 'Intro', position: 0, lessons: {
        create: { title: 'Lesson one', position: 0, content: 'Reading list' },
      } } },
      enrollments: { create: { studentId: student.id } },
    } });
    await signIn(page, admin.email);
    await page.goto('/dashboard/courses/' + course.id);
    await page.getByRole('button', { name: 'Edit course' }).click();
    const form = page.getByRole('dialog');
    await form.getByLabel('Course title').fill('Updated title');
    await form.getByLabel('Course cover').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: await page.screenshot() });
    await form.getByLabel('Category').fill('Reading');
    await form.getByLabel('Description').fill('Course overview');
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('heading', { name: 'Updated title' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('paragraph').filter({ hasText: 'Course overview' })).toBeVisible();
    const cover = page.locator('img[src*="/api/course-covers/"]');
    await expect(cover).toBeVisible();
    expect((await page.request.get((await cover.getAttribute('src'))!)).status()).toBe(200);
    await page.getByRole('button', { name: 'Edit course' }).click();
    await form.getByLabel('Remove current cover').check();
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(cover).toHaveCount(0);
    await page.getByText('Lesson one', { exact: true }).click();
    const file = { name: 'Notes.pdf', mimeType: 'application/pdf' };
    const picker = page.getByLabel('Lesson PDF');
    await picker.setInputFiles({ ...file, buffer: Buffer.from('not a PDF') });
    await expect(page.getByText('Choose a valid PDF file.')).toBeVisible();
    expect(objects.size).toBe(0);
    const buffer = await page.pdf();
    await picker.setInputFiles({ ...file, buffer });
    const link = page.getByRole('link', { name: 'Notes.pdf' });
    await expect(link).toBeVisible();
    const url = (await link.getAttribute('href'))!;
    expect((await (await page.request.get(url)).body()).equals(buffer)).toBe(true);
    expect((await learner.request.get(url)).status()).toBe(401);
    await signIn(learner, student.email);
    expect((await learner.request.get(url)).status()).toBe(404);
    await page.getByRole('button', { name: 'Publish lesson' }).click();
    await expect(page.getByRole('button', { name: 'Publish lesson' })).toHaveCount(0);
    await learner.goto('/learn/' + slug + '/' + course.id);
    await expect(learner.getByRole('link', { name: /Notes.pdf/ })).toHaveAttribute('href', url);
    expect((await (await learner.request.get(url)).body()).equals(buffer)).toBe(true);
    await db.enrollment.updateMany({ where: { courseId: course.id }, data: { status: 'CANCELLED' } });
    expect((await learner.request.get(url)).status()).toBe(404);
    await page.getByRole('button', { name: 'Delete lesson' }).click();
    await expect(page.getByRole('dialog')).toContainText('at least one published lesson');
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Remove Notes.pdf' }).click();
    await expect(link).toHaveCount(0);
    expect(objects.size).toBe(0);
    expect((await page.request.get(url)).status()).toBe(404);
    await picker.setInputFiles({ ...file, buffer });
    await expect(link).toBeVisible();
    await db.course.update({ where: { id: course.id }, data: { status: 'DRAFT' } });
    await page.reload();
    await page.getByRole('button', { name: 'Delete module' }).click();
    await expect(form).toContainText('1 attachment');
    await form.getByRole('button', { name: 'Delete module' }).click();
    await expect(page.getByText('No modules yet.')).toBeVisible();
    expect(objects.size).toBe(0);
  } finally {
    storage.close();
    await learner.close();
  }
});
