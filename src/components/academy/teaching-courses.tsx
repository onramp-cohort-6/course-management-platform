'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { COURSE_TITLE_MAX, COURSE_DESCRIPTION_MAX } from '~/modules/courses/course-fields';
import { courseLessons, workspaceUrl, type AcademyId, type Course, type CourseTone } from '~/modules/academy/demo-data';
import { useAcademy } from '~/modules/academy/demo-provider';
import { CourseStatusPill, EmptyState, Modal, type CourseStatus } from './academy-ui';
import type { CourseDetails } from '~/modules/instructor-courses/instructor-courses.dto';
import { Icon } from './icon';

type CourseRow = { id: string; title: string; tone: CourseTone; status: CourseStatus; moduleCount: number; lessonCount: number };

export function TeachingCourses({ academyId }: { academyId: AcademyId }) {
  const { courses, update } = useAcademy(academyId);
  function createDraft(details: CourseDetails) {
    const id = crypto.randomUUID();
    const course: Course = {
      ...details, id, tone: 'lilac', category: 'Course',
      code: `COURSE-${id.slice(0, 8).toUpperCase()}`, status: 'draft', modules: [],
    };
    update((state) => ({ ...state, courses: [...state.courses, course] }));
    return id;
  }
  const rows = [...courses].sort((a, b) => Number(a.status !== 'draft') - Number(b.status !== 'draft')).map((course) => ({
    ...course, moduleCount: course.modules.length, lessonCount: courseLessons(course).length,
  }));
  return <TeachingCourseList courses={rows} courseUrl={(id) => workspaceUrl(academyId, 'teach', id)} createDraft={createDraft} />;
}

export function TeachingCourseList({ courses, courseUrl, createDraft }: {
  courses: CourseRow[];
  courseUrl: (id: string) => string;
  createDraft: (details: CourseDetails) => string | Promise<string>;
}) {
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  function close() {
    if (pending) return;
    setError('');
    setCreating(false);
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title')).trim();
    if (!title) return setError('Enter a course title.');
    setError('');
    setPending(true);
    try {
      const id = await createDraft({ title, description: String(data.get('description')).trim() });
      setCreating(false);
      router.push(courseUrl(id));
    } catch {
      setError('Could not create the draft. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><h1>Teaching courses</h1><p>Build lessons and publish courses.</p></div>
        <Button className="page-action" onClick={() => setCreating(true)}><Icon name="plus" size={18} />New course</Button>
      </div>
      {courses.length ? <div className="teaching-list">
        {courses.map((course) => (
          <Link key={course.id} href={courseUrl(course.id)} className="teaching-row">
            <span className={`icon-tile tone-${course.tone}`}><Icon name="bookOpen" /></span>
            <span className="teaching-row-copy"><strong>{course.title}</strong><small>{course.moduleCount} {course.moduleCount === 1 ? 'module' : 'modules'} <span>·</span> {course.lessonCount} {course.lessonCount === 1 ? 'lesson' : 'lessons'}</small></span>
            <CourseStatusPill status={course.status} />
            <Icon name="chevron" size={18} />
          </Link>
        ))}
      </div> : <EmptyState icon="book" title="No courses yet"><Button onClick={() => setCreating(true)}>New course</Button></EmptyState>}
      {creating && <Modal title="New course" onClose={close}>
        <form className="modal-body form-stack" onSubmit={create}>
          <label className="field-label">Course title<input className="field" name="title" required maxLength={COURSE_TITLE_MAX} pattern=".*\S.*" /></label>
          <label className="field-label">Description<textarea className="field" name="description" rows={3} maxLength={COURSE_DESCRIPTION_MAX} /></label>
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="form-actions"><Button type="button" variant="outline" onClick={close} disabled={pending}>Cancel</Button><Button disabled={pending}>{pending ? 'Creating draft…' : 'Create draft'}</Button></div>
        </form>
      </Modal>}
    </>
  );
}
