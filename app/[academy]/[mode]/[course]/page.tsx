import { notFound } from 'next/navigation';
import { CoursePage } from '~/components/academy/course-page';
import { isAcademyId, isMode } from '~/modules/academy/demo-data';

export default async function CourseRoute({ params, searchParams }: PageProps<'/[academy]/[mode]/[course]'>) {
  const { academy, mode, course } = await params;
  if (!isAcademyId(academy) || !isMode(mode)) notFound();
  const { lesson, view } = await searchParams;
  return (
    <CoursePage
      academyId={academy}
      mode={mode}
      courseId={course}
      lessonId={typeof lesson === 'string' ? lesson : undefined}
      discussion={view === 'discussion'}
    />
  );
}
