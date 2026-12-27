import { StudentLibrary } from '~/components/learn/student-library';

export default async function StudentLibraryPage({ params }: PageProps<'/learn/[academy]'>) {
  const { academy } = await params;
  return <StudentLibrary academy={academy} />;
}
