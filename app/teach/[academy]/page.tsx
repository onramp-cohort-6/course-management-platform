import { InstructorCourseList } from '~/components/academy/instructor-courses';

export default async function TeachingPage({ params }: PageProps<'/teach/[academy]'>) {
  const { academy } = await params;
  return <InstructorCourseList academy={academy} />;
}
