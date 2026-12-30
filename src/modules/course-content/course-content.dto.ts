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
    _count: z.object({ progress: z.number(), materials: z.number() }),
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

const id = z.string().min(1);
export const editContentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('module'), courseId: id, moduleId: id, title: titleSchema }),
  lessonSchema.extend({ kind: z.literal('lesson'), courseId: id, moduleId: id, lessonId: id, title: titleSchema }),
]);

// A null parent is the top-level module list.
export const moveContentSchema = z.object({
  courseId: id, itemId: id, from: id.nullable(), to: id.nullable(),
  index: z.number().int().nonnegative(),
  sourceOrder: z.array(id), destinationOrder: z.array(id).optional(),
}).refine(({ from, to }) => (from === null) === (to === null));

export type EditContentInput = z.infer<typeof editContentSchema>;
export type MoveContentInput = z.infer<typeof moveContentSchema>;

export const deleteContentSchema = z.object({
  courseId: id,
  moduleId: id,
  target: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('lesson'), lessonId: id }),
    z.object({ kind: z.literal('module'), lessonIds: z.array(id) }),
  ]),
});
export type DeleteContentInput = z.infer<typeof deleteContentSchema>;
