import { z } from 'zod';

const idSchema = z.string().trim().min(1).max(64);

export const joinCourseInputSchema = z.object({
  code: z.string().trim().toUpperCase().min(1, 'Enter a course code.').max(24),
});

export const courseInputSchema = z.object({ courseId: idSchema });

export const completeLessonInputSchema = z.object({ lessonId: idSchema });

export type Progress = { count: number; total: number; percent: number };
