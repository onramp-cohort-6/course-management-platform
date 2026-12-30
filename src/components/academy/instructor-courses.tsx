'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CourseStatus as StoredCourseStatus } from '@prisma/client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '~/components/ui/button';
import { teachingCoursePath } from '~/modules/courses/routes';
import { useTRPC } from '~/trpc/react';
import { EmptyState, type CourseStatus } from './academy-ui';
import { CourseEditorView } from './instructor-course-editor';
import { Icon } from './icon';
import { TeachingCourseList } from './teaching-courses';
import { WorkspaceFrame } from './workspace';

const courseStatus = { DRAFT: 'draft', PUBLISHED: 'published', ARCHIVED: 'archived' } satisfies Record<StoredCourseStatus, CourseStatus>;

function useTeachingCourses(academy: string) {
  const trpc = useTRPC();
  return useQuery(trpc.instructorCourses.list.queryOptions({ academy }, { retry: false }));
}

export function InstructorWorkspace({ academy, academyName, name, children }: {
  academy: string;
  academyName: string;
  name: string;
  children: ReactNode;
}) {
  const { course: courseId } = useParams<{ course?: string }>();
  const { data } = useTeachingCourses(academy);

  return <WorkspaceFrame academyId={academy} academyName={academyName} instructor name={name} roleLabel="Instructor"
    courses={(data ?? []).map((course) => ({ ...course, tone: 'lilac' }))} courseId={courseId}
    courseUrl={(id) => teachingCoursePath(academy, id)} accountUrl={`/account?${new URLSearchParams({ academy })}`}>
    {children}
  </WorkspaceFrame>;
}

export function InstructorCourseList({ academy }: { academy: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const courses = useTeachingCourses(academy);
  const create = useMutation(trpc.instructorCourses.create.mutationOptions());

  if (courses.isPending) return <p role="status">Loading courses…</p>;
  if (!courses.data) return <EmptyState icon="book" title="Could not load courses">
    <Button onClick={() => void courses.refetch()}>Try again</Button>
  </EmptyState>;

  return <TeachingCourseList
    courses={courses.data.map((course) => ({ ...course, status: courseStatus[course.status], tone: 'lilac' }))}
    courseUrl={(id) => teachingCoursePath(academy, id)}
    createDraft={async (details) => {
      const { id } = await create.mutateAsync({ academy, ...details });
      await queryClient.invalidateQueries({ queryKey: trpc.instructorCourses.list.queryKey({ academy }) });
      return id;
    }}
  />;
}

export function InstructorCourseEditor({ academy, courseId }: { academy: string; courseId: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const input = { academy, courseId };
  const course = useQuery(trpc.instructorCourses.byId.queryOptions(input, { retry: false }));
  const save = useMutation(trpc.instructorCourses.save.mutationOptions());
  const addModule = useMutation(trpc.instructorCourses.addModule.mutationOptions());
  const publishLesson = useMutation(trpc.instructorCourses.publishLesson.mutationOptions());
  const addLesson = useMutation(trpc.instructorCourses.addLesson.mutationOptions());
  const home = teachingCoursePath(academy);

  async function refreshCourse() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.instructorCourses.byId.queryKey(input) }),
      queryClient.invalidateQueries({ queryKey: trpc.instructorCourses.list.queryKey({ academy }) }),
    ]);
  }

  if (course.isPending) return <p role="status">Loading course…</p>;
  if (!course.data) {
    const unavailable = course.error?.data?.code === 'NOT_FOUND';
    return <EmptyState icon="book" title={unavailable ? 'This course is unavailable' : 'Could not load the course'}>
      {unavailable ? <Button asChild><Link href={home}>Back to courses</Link></Button>
        : <Button onClick={() => void course.refetch()}>Try again</Button>}
    </EmptyState>;
  }
  const { id, title, description, courseCode, status, modules } = course.data;

  return <>
    <Link href={home} className="back-link"><Icon name="back" size={16} />Teaching courses</Link>
    <div className="page-heading course-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div></div>
    <CourseEditorView key={id} course={{
      id, title, description: description ?? '', code: courseCode, status: courseStatus[status],
      modules: modules.map((module) => ({
        ...module, lessons: module.lessons.map(({ content, ...lesson }) => ({ ...lesson, body: content })),
      })),
    }} saveDetails={async (details, publish) => {
      await save.mutateAsync({ ...input, ...details, publish });
      await refreshCourse();
    }} addModule={async (title) => {
      await addModule.mutateAsync({ ...input, title });
      await refreshCourse();
    }} publishLesson={async (lessonId) => {
      await publishLesson.mutateAsync({ ...input, lessonId });
      await refreshCourse();
    }} addLesson={async (lesson) => {
      await addLesson.mutateAsync({ ...input, ...lesson });
      await refreshCourse();
    }} />
  </>;
}
