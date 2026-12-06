'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { courseLessons, workspaceUrl, type AcademyId, type Course } from '~/modules/academy/demo-data';
import { useAcademy } from '~/modules/academy/demo-provider';
import { EmptyState, Modal } from './academy-ui';
import { Icon } from './icon';

export function TeachingCourses({ academyId }: { academyId: AcademyId }) {
  const { courses, update } = useAcademy(academyId);
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title')).trim();
    if (!title) return;
    const id = crypto.randomUUID();
    const course: Course = {
      id, title, description: String(data.get('description')).trim(), tone: 'lilac', category: 'Course',
      code: `COURSE-${id.slice(0, 8).toUpperCase()}`, status: 'draft', modules: [],
    };
    update((state) => ({ ...state, courses: [...state.courses, course] }));
    setCreating(false);
    router.push(workspaceUrl(academyId, 'teach', id));
  }

  return (
    <>
      <div className="page-heading">
        <div><h1>Teaching courses</h1><p>Build lessons, publish courses, and answer student questions.</p></div>
        <Button className="page-action" onClick={() => setCreating(true)}><Icon name="plus" size={18} />New course</Button>
      </div>
      {courses.length ? <div className="teaching-list">
        {[...courses].sort((a, b) => Number(a.status !== 'draft') - Number(b.status !== 'draft')).map((course) => (
          <Link key={course.id} href={workspaceUrl(academyId, 'teach', course.id)} className="teaching-row">
            <span className={`icon-tile tone-${course.tone}`}><Icon name="bookOpen" /></span>
            <span className="teaching-row-copy"><strong>{course.title}</strong><small>{course.modules.length} {course.modules.length === 1 ? 'module' : 'modules'} <span>·</span> {courseLessons(course).length} {courseLessons(course).length === 1 ? 'lesson' : 'lessons'}</small></span>
            <span className={`status-pill ${course.status}`}>{course.status === 'draft' ? 'Draft' : 'Published'}</span>
            <Icon name="chevron" size={18} />
          </Link>
        ))}
      </div> : <EmptyState icon="book" title="No courses yet"><Button onClick={() => setCreating(true)}>New course</Button></EmptyState>}
      {creating && <Modal title="New course" onClose={() => setCreating(false)}>
        <form className="modal-body form-stack" onSubmit={create}>
          <label className="field-label">Course title<input className="field" name="title" required maxLength={90} pattern=".*\S.*" /></label>
          <label className="field-label">Description<textarea className="field" name="description" rows={3} maxLength={360} /></label>
          <div className="form-actions"><Button type="button" variant="outline" onClick={() => setCreating(false)}>Cancel</Button><Button>Create draft</Button></div>
        </form>
      </Modal>}
    </>
  );
}
