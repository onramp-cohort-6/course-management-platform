import { courseStatusSchema } from '../academy/course-types';
import { z } from 'zod';

export const titleSchema = z.string().trim().min(1, 'Enter a title.').max(90);
export const lessonSchema = z.object({
  content: z.string().trim().min(1, 'Enter lesson text.').max(5000),
  minutes: z.coerce.number().int().min(1).max(240),
});

const moduleInputSchema = z.object({ courseId: z.string().min(1), title: titleSchema, moduleId: z.null() });
export const contentInputSchema = z.union([
  moduleInputSchema,
  lessonSchema.extend({ courseId: z.string().min(1), title: titleSchema, moduleId: z.string().min(1) }),
]);
export const publishLessonSchema = z.object({ courseId: z.string().min(1), lessonId: z.string().min(1) });
export const moduleSchema = z.object({
  id: z.string(), title: z.string(),
  lessons: z.array(z.object({
    id: z.string(), title: z.string(), minutes: z.number(), content: z.string(),
    status: courseStatusSchema,
    materials: z.array(z.object({ id: z.string(), title: z.string() })),
  })),
});

export type ContentInput = z.infer<typeof contentInputSchema>;
export type Module = z.infer<typeof moduleSchema>;

export const attachmentSchema = publishLessonSchema.extend({ materialId: z.string().min(1) });
export const pdfFormSchema = z.instanceof(FormData).transform(form => ({
  courseId: form.get('courseId'), lessonId: form.get('lessonId'), file: form.get('file'),
})).pipe(publishLessonSchema.extend({
  file: z.instanceof(File)
    .refine(file => file.size > 0 && file.size <= 5 * 1024 * 1024, 'Choose a PDF up to 5 MB.')
    .refine(file => /\.pdf$/i.test(file.name) && (!file.type || file.type === 'application/pdf'), 'Choose a PDF file.'),
}));
