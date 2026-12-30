import { z } from 'zod';
import { courseTitleSchema, courseDescriptionSchema } from './course-fields';
import { moduleSchema } from '../course-content/course-content.dto';
import { courseMemberSchema, courseStatusSchema } from '../academy/course-types';

export const courseForm = z.instanceof(FormData).transform(form => Object.fromEntries(form));

const fieldsSchema = z.object({
  cover: z.instanceof(File).optional(),
  removeCover: z.literal('on').optional(),
  title: courseTitleSchema,
  category: z.string().trim().max(80).optional(),
  description: courseDescriptionSchema.optional(),
});

export const editCourseSchema = fieldsSchema.extend({ courseId: z.string().min(1) });
export type EditCourseInput = z.infer<typeof editCourseSchema>;
export const draftSchema = fieldsSchema.extend({
  instructorId: z.string().min(1, 'Select an instructor.'),
});

export const assignmentSchema = z.object({
  courseId: z.string().min(1),
  currentId: z.string().nullable(),
  nextId: z.string().min(1),
}).refine(input => input.currentId !== input.nextId);

export type DraftInput = z.infer<typeof draftSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;

export const courseIdSchema = z.object({ courseId: z.string().min(1) });
export const academySchema = z.object({ tenantId: z.string().min(1) });
export const publishCourseSchema = academySchema.extend(courseIdSchema.shape);

const courseSchema = z.object({
  title: z.string(), status: courseStatusSchema, instructorId: z.string().nullable(),
});
const rowSchema = courseSchema.extend({
  coverFile: z.string().nullable(),
  id: z.string(), instructor: courseMemberSchema.omit({ id: true }).nullable(),
  enrolled: z.number().int(), completed: z.number().int(),
});
export const directorySchema = z.object({ courses: z.array(rowSchema), instructors: z.array(courseMemberSchema) });
export const detailsSchema = z.object({
  course: courseSchema.extend({ coverFile: z.string().nullable(), category: z.string().nullable(), description: z.string().nullable(), courseCode: z.string(), modules: z.array(moduleSchema) }),
  published: z.boolean(), ready: z.boolean(), instructors: z.array(courseMemberSchema),
  available: z.array(courseMemberSchema),
  enrollments: z.array(courseMemberSchema.extend({
    cancelled: z.boolean(), completedLessons: z.number().int().nonnegative(), totalLessons: z.number().int().nonnegative(),
  })),
}).nullable();
export type RosterStudent = NonNullable<z.infer<typeof detailsSchema>>['enrollments'][number];
export const assignedSchema = z.array(courseSchema.omit({ instructorId: true }).extend({
  id: z.string(), courseCode: z.string(), ready: z.boolean(),
}));

export type Instructor = z.infer<typeof courseMemberSchema>;
export type CourseRow = z.infer<typeof rowSchema>;
