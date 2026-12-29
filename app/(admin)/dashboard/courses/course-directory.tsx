'use client';

import type { CourseRow } from '~/modules/courses/courses.dto';
import { CourseCover } from './course-cover';
import Link from 'next/link';
import { useState } from 'react';

const statuses = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' };

export function CourseDirectory({ courses }: { courses: CourseRow[] }) {
  const [instructor, setInstructor] = useState('');
  const [status, setStatus] = useState('');
  const instructors = new Map(courses.flatMap(course =>
    course.instructorId && course.instructor ? [[course.instructorId, course.instructor] as const] : []));
  const visible = courses.filter(course =>
    (!instructor || course.instructorId === instructor) && (!status || course.status === status));

  return (
    <>
      <div className="panel !p-0">
        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <label className="field-label">Instructor
            <select className="field" value={instructor} onChange={event => setInstructor(event.target.value)}>
              <option value="">All instructors</option>
              {Array.from(instructors, ([id, user]) => (
                <option key={id} value={id}>{user.fullName} ({user.email})</option>
              ))}
            </select>
          </label>
          <label className="field-label">Status
            <select className="field" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="">All statuses</option>
              {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm [&_td]:px-5 [&_td]:py-4 [&_th]:px-5 [&_th]:py-3">
            <thead className="bg-muted text-muted-foreground">
              <tr><th>Course</th><th>Instructor</th><th>Status</th><th>Enrolled students</th><th>Completed</th></tr>
            </thead>
            <tbody>
              {visible.map(course => (
                <tr key={course.id} className="border-t border-border">
                  <td className="font-semibold">
                    <Link className="flex items-center gap-3 hover:text-primary hover:underline" href={'/dashboard/courses/' + course.id}>
                      <CourseCover course={course} />{course.title}
                    </Link>
                  </td>
                  <td>{course.instructor?.fullName ?? 'Unassigned'}</td>
                  <td><span className={'status-pill bg-muted ' + course.status.toLowerCase()}>
                    {statuses[course.status]}
                  </span></td>
                  <td>
                    <Link className="font-semibold text-primary hover:underline" href={'/dashboard/courses/' + course.id}
                      aria-label={'View enrolled students for ' + course.title}>
                      {course.enrolled} · View roster
                    </Link>
                  </td>
                  <td>{course.completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <p className="muted p-8 text-center text-sm" role="status">
          {courses.length ? 'No courses match these filters.' : 'No courses in this academy yet.'}
        </p>}
      </div>
    </>
  );
}
