import { notFound } from 'next/navigation';
import { CourseLibrary } from '~/components/academy/course-library';
import { TeachingCourses } from '~/components/academy/teaching-courses';
import { isAcademyId, isMode } from '~/modules/academy/demo-data';

export default async function AcademyPage({ params }: PageProps<'/[academy]/[mode]'>) {
  const { academy, mode } = await params;
  if (!isAcademyId(academy) || !isMode(mode)) notFound();
  return mode === 'learn' ? <CourseLibrary academyId={academy} /> : <TeachingCourses academyId={academy} />;
}
