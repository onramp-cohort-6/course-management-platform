'use client';

import { useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useCourseFeedback } from '~/components/academy/use-course-feedback';
import { useTRPC } from '~/trpc/react';

import type { Student, EnrollmentInput } from '~/modules/enrollments/enrollments.dto';
import type { RosterStudent } from '~/modules/courses/courses.dto';

function StudentProgress({ student }: { student: RosterStudent }) {
  const { completedLessons: done, totalLessons: total } = student;
  const complete = total > 0 && done === total;
  const percent = total ? Math.floor(100 * done / total) : 0;
  const status = !total ? 'No published lessons' : complete ? 'Completed' : done ? 'In progress' : 'Not started';
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className={complete ? 'text-emerald-700' : 'text-foreground'}>{status}</span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <progress aria-label={student.fullName + ' course progress'} value={done} max={total || 1}
        className={`my-1.5 block h-1.5 w-full overflow-hidden rounded-full ${complete ? 'accent-emerald-600' : 'accent-primary'}`} />
      <p className="muted">{done} of {total} published lessons completed</p>
    </div>
  );
}

export function Roster({ tenantId, courseId, published, available, enrollments }: {
  tenantId: string;
  courseId: string;
  published: boolean;
  available: Student[];
  enrollments: RosterStudent[];
}) {
  const trpc = useTRPC();
  const feedback = useCourseFeedback('Could not update enrollment. Refresh the roster and try again.');
  const { mutate, isPending: pending } = useMutation(trpc.enrollments.change.mutationOptions(feedback));
  const [selected, setSelected] = useState('');
  const [target, setTarget] = useState<Student>();
  const dialog = useRef<HTMLDialogElement>(null);

  function update(id: string, action: EnrollmentInput['action']) {
    mutate({ tenantId, courseId, studentId: id, action }, {
      onSuccess: () => {
        dialog.current?.close();
        setSelected('');
        toast.success(action === 'enroll' ? 'Student enrolled.' :
          action === 'cancel' ? 'Enrollment cancelled.' : 'Enrollment reactivated.');
      },
    });
  }

  return (
    <section className="panel">
      {published ? (
        <form className="mb-6 flex flex-wrap items-end gap-3" onSubmit={event => {
          event.preventDefault();
          update(selected, 'enroll');
        }}>
          <label className="field-label min-w-0 flex-1">Student
            <select className="field" value={selected} disabled={pending || !available.length}
              onChange={event => setSelected(event.target.value)} required>
              <option value="">{available.length ? 'Select a student' : 'No eligible students'}</option>
              {available.map(student => (
                <option key={student.id} value={student.id}>{student.fullName} ({student.email})</option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={pending || !selected}>Enroll student</Button>
        </form>
      ) : <p className="muted mb-5">Enrollment changes are available for published courses only.</p>}
      {[false, true].map(cancelled => {
        const students = enrollments.filter(student => student.cancelled === cancelled);
        if (cancelled && !students.length) return null;
        return (
          <div key={String(cancelled)} className="mb-5">
            <h2>{cancelled ? 'Cancelled enrollments' : 'Enrolled students'} ({students.length})</h2>
            {!students.length && <p className="muted mt-4">No students enrolled yet.</p>}
            <ul className="mt-3 divide-y divide-border">
              {students.map(student => (
                <li key={student.id} className="grid items-center gap-3 py-4 text-sm md:grid-cols-[1fr_1fr_10rem] md:gap-6">
                  <div className="break-all">
                    <p className="font-semibold">{student.fullName}</p>
                    <p className="muted">{student.email}</p>
                  </div>
                  <StudentProgress student={student} />
                  {published && <Button className="justify-self-start md:justify-self-end" variant="outline" size="sm" disabled={pending}
                    onClick={() => {
                      if (cancelled) return update(student.id, 'reactivate');
                      setTarget(student);
                      dialog.current?.showModal();
                    }}>
                    {cancelled ? 'Reactivate' : 'Cancel enrollment'}
                  </Button>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <dialog ref={dialog} aria-labelledby="cancel-title" onClose={() => setTarget(undefined)}
        className="panel m-auto w-[calc(100%-2rem)] max-w-md !p-6 text-foreground backdrop:bg-black/40">
        <h2 id="cancel-title">Cancel enrollment?</h2>
        <p className="mt-3 break-words text-sm">
          Cancel enrollment for {target?.fullName} ({target?.email})? Their progress will be saved.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={() => dialog.current?.close()} disabled={pending}>Keep enrollment</Button>
          <Button className="bg-red-700 hover:bg-red-800" disabled={pending}
            onClick={() => target && update(target.id, 'cancel')}>Cancel enrollment</Button>
        </div>
      </dialog>
    </section>
  );
}
