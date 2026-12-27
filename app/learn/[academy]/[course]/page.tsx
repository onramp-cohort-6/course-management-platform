import { StudentCourse } from '~/components/learn/student-course';

export default async function StudentCoursePage({ params, searchParams }: PageProps<'/learn/[academy]/[course]'>) {
  const { academy, course } = await params;
  const { lesson } = await searchParams;
  return <StudentCourse key={course} academy={academy} courseId={course} lessonId={typeof lesson === 'string' ? lesson : undefined} />;
}
