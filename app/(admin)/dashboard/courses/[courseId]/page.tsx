import { CourseCover } from '../course-cover';
import { CourseForm } from '../course-form';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getServerCaller } from '~/trpc/server';
import { PublishCourse } from '~/components/academy/publish-course';
import { CourseContent } from './course-content';
import { Assignment } from './assignment';
import { Roster } from './roster';
import { requireAdmin } from '~/server/auth/require-admin';

export default async function RosterPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { tenant } = await requireAdmin();
  const { courseId } = await params;
  const details = await getServerCaller().courses.details({ tenantId: tenant.id, courseId });
  if (!details) notFound();
  const { course, published, ready, instructors, available, enrollments } = details;

  return (
    <>
      <Link href="/dashboard/courses" className="text-sm font-semibold text-primary hover:underline">Back to courses</Link>
      <div className="page-heading mt-4 flex-wrap">
        <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-4 max-sm:flex-auto">
          <CourseCover course={course} large />
          <div className="min-w-0">
            <h1>{course.title}</h1>
            <p>{published ? 'Published · Course code ' + course.courseCode : course.status === 'DRAFT' ? 'Draft' : 'Archived'}</p>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-start justify-end gap-2">
          {course.status !== 'ARCHIVED' && <CourseForm tenantId={tenant.id} courseId={courseId} course={course} />}
          {course.status === 'DRAFT' && (
            <PublishCourse tenantId={tenant.id} courseId={courseId} ready={ready} />
          )}
        </div>
      </div>
      {(course.category || course.description) && <section className="panel mb-5">
        {course.category && <span className="text-sm font-semibold text-primary">{course.category}</span>}
        {course.description && <p className="whitespace-pre-wrap break-words">{course.description}</p>}
      </section>}
      <Assignment key={courseId + course.instructorId} tenantId={tenant.id} courseId={courseId}
        currentId={course.instructorId} instructors={instructors} />
      <CourseContent key={'content-' + courseId} tenantId={tenant.id} courseId={courseId} modules={course.modules} published={published} editable={course.status !== 'ARCHIVED'} />
      <Roster key={courseId} tenantId={tenant.id} courseId={courseId} published={published}
        available={available} enrollments={enrollments} />
    </>
  );
}
