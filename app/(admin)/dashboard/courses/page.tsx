import { getServerCaller } from '~/trpc/server';
import { requireAdmin } from '~/server/auth/require-admin';
import { CreateCourse } from './create-course';
import { CourseDirectory } from './course-directory';

export default async function CoursesPage() {
  const { tenant } = await requireAdmin();
  const { instructors, courses } = await getServerCaller().courses.list({ tenantId: tenant.id });
  return (
    <>
      <div className="page-heading flex-wrap">
        <h1>Courses</h1>
        <CreateCourse key={tenant.id} tenantId={tenant.id} instructors={instructors} />
      </div>
      <CourseDirectory key={tenant.id} courses={courses} />
    </>
  );
}
