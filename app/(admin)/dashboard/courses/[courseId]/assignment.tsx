'use client';

import { useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useCourseFeedback } from '~/components/academy/use-course-feedback';
import { useTRPC } from '~/trpc/react';

import type { Instructor } from '~/modules/courses/courses.dto';

export function Assignment({ tenantId, courseId, currentId, instructors }: {
  tenantId: string;
  courseId: string;
  currentId: string | null;
  instructors: Instructor[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState('');
  const trpc = useTRPC();
  const feedback = useCourseFeedback('Could not reassign the course. Try again.');
  const { mutate, isPending: pending } = useMutation(trpc.courses.reassign.mutationOptions(feedback));
  const current = instructors.find(user => user.id === currentId);
  const next = instructors.find(user => user.id === selected);
  const options = instructors.filter(user => user.id !== currentId);

  function confirm() {
    if (!next) return;
    mutate({ tenantId, courseId, currentId, nextId: next.id }, {
      onSuccess: () => {
        dialog.current?.close();
        toast.success('Course reassigned to ' + next.fullName + '.');
      },
    });
  }

  return (
    <section className="panel mb-5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2>Instructor</h2>
        <p className="mt-1 text-sm font-semibold">{current?.fullName ?? 'Instructor unavailable'}</p>
        <p className="muted text-sm break-all">{current?.email}</p>
      </div>
      {options.length ? (
        <Button variant="outline" onClick={() => dialog.current?.showModal()}>Reassign instructor</Button>
      ) : <p className="muted text-sm">No other instructors in this academy.</p>}
      <dialog ref={dialog} aria-labelledby="assignment-title" onClose={() => setSelected('')}
        onCancel={event => { if (pending) event.preventDefault(); }}
        className="panel m-auto w-[calc(100%-2rem)] max-w-md !p-6 text-foreground backdrop:bg-black/40">
        <h2 id="assignment-title">Reassign instructor</h2>
        <label className="field-label mt-4">New instructor
          <select className="field" disabled={pending} value={selected} onChange={event => setSelected(event.target.value)}>
            <option value="">Select an instructor</option>
            {options.map(user => <option key={user.id} value={user.id}>{user.fullName} ({user.email})</option>)}
          </select>
        </label>
        {next && <p className="mt-4 text-sm">
          Transfer this course from {current?.fullName ?? 'the current instructor'} to {next.fullName}?
          Course content, enrollments and student progress will be preserved.
        </p>}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</Button>
          <Button disabled={!next || pending} onClick={confirm}>{pending ? 'Reassigning…' : 'Confirm reassignment'}</Button>
        </div>
      </dialog>
    </section>
  );
}
