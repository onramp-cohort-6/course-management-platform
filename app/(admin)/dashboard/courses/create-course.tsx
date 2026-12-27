'use client';

import { useRef } from 'react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import type { Instructor } from '~/modules/courses/courses.dto';
import { useMutation } from '@tanstack/react-query';
import { useCourseFeedback } from '~/components/academy/use-course-feedback';
import { useTRPC } from '~/trpc/react';

export function CreateCourse({ tenantId, instructors }: {
  tenantId: string;
  instructors: Instructor[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trpc = useTRPC();
  const feedback = useCourseFeedback('Could not create the course. Try again.');
  const { mutate, isPending: pending } = useMutation(trpc.courses.create.mutationOptions(feedback));

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    mutate({ tenantId, title: String(data.get('title')), instructorId: String(data.get('instructorId')) }, {
      onSuccess: () => {
        form.reset();
        dialog.current?.close();
        toast.success('Draft course created.');
      },
    });
  }

  return (
    <>
      <Button onClick={() => dialog.current?.showModal()}>Create course</Button>
      <dialog ref={dialog} aria-labelledby="create-title"
        className="panel m-auto w-[calc(100%-2rem)] max-w-md !p-6 text-foreground backdrop:bg-black/40">
        <h2 id="create-title">Create course</h2>
        <form className="mt-5 grid gap-4" onSubmit={submit}>
          <label className="field-label">Course title
            <input name="title" className="field" required maxLength={200} />
          </label>
          <label className="field-label">Assigned instructor
            <select className="field" name="instructorId" required>
              <option value="">Select an instructor</option>
              {instructors.map(user => <option key={user.id} value={user.id}>{user.fullName} ({user.email})</option>)}
            </select>
          </label>
          {!instructors.length && <p className="muted text-sm">Invite an instructor and wait for them to join first.</p>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button disabled={pending || !instructors.length}>{pending ? 'Creating…' : 'Create draft'}</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
