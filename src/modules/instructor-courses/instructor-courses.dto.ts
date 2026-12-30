import { z } from 'zod';
import { courseTitleSchema, courseDescriptionSchema } from '../courses/course-fields';
import { publishLessonSchema } from '../course-content/course-content.dto';
export { publishLessonSchema };

const title = z.string().trim().min(1, 'Enter a title.').max(90);
const idSchema = z.string().trim().min(1).max(64);

export const teachingAcademySchema = z.object({ academy: z.string().min(1).max(60) });
export const courseIdSchema = z.object({ courseId: idSchema });
export const courseDetailsSchema = z.object({ title: courseTitleSchema, description: courseDescriptionSchema });
export const saveCourseSchema = courseIdSchema.merge(courseDetailsSchema).extend({ publish: z.boolean() });
export const addModuleSchema = courseIdSchema.extend({ title });
export const addLessonSchema = addModuleSchema.extend({
  moduleId: idSchema,
  body: z.string().trim().min(1, 'Enter the lesson text.').max(5000),
  minutes: z.number().int().min(1).max(240),
});

export type CourseDetails = z.infer<typeof courseDetailsSchema>;
export type LessonDetails = Pick<z.infer<typeof addLessonSchema>, 'moduleId' | 'title' | 'body' | 'minutes'>;
