import { z } from 'zod';

export const COURSE_TITLE_MAX = 200;
export const COURSE_DESCRIPTION_MAX = 4000;

export const courseTitleSchema = z.string().trim().min(1, 'Enter a course title.').max(COURSE_TITLE_MAX);
export const courseDescriptionSchema = z.string().trim().max(COURSE_DESCRIPTION_MAX);
