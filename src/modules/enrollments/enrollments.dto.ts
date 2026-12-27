import { courseMemberSchema } from '../academy/course-types';
import { z } from 'zod';

export const enrollmentSchema = z.object({
  courseId: z.string().min(1),
  studentId: z.string().min(1),
  action: z.enum(['enroll', 'cancel', 'reactivate']),
});

export type EnrollmentInput = z.infer<typeof enrollmentSchema>;
export type Student = z.infer<typeof courseMemberSchema>;
