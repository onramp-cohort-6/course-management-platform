import { notFound } from 'next/navigation';
import { InstructorCourseEditor } from '~/components/academy/instructor-courses';
import { courseIdSchema } from '~/modules/instructor-courses/instructor-courses.dto';

export default async function TeachingCoursePage({ params }: PageProps<'/teach/[academy]/[course]'>) {
  const { academy, course } = await params;
  if (!courseIdSchema.safeParse({ courseId: course }).success) notFound();
  return <InstructorCourseEditor academy={academy} courseId={course} />;
}
