'use client';

import { useRef } from 'react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import type { Instructor } from '~/modules/courses/courses.dto';
import { useMutation } from '@tanstack/react-query';
import { useCourseFeedback } from '~/components/academy/use-course-feedback';
import { useTRPC } from '~/trpc/react';

type Fields = { coverFile: string | null; title: string; category: string | null; description: string | null };
type Props = { tenantId: string } & (
  | { instructors: Instructor[]; course?: never; courseId?: never }
  | { course: Fields; courseId: string; instructors?: never }
);

export function CourseForm({ tenantId, instructors, course, courseId }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trpc = useTRPC();
  const feedback = useCourseFeedback('Could not save the course. If uploading a cover, check file storage and try again.');
  const create = useMutation(trpc.courses.create.mutationOptions(feedback));
  const update = useMutation(trpc.courses.update.mutationOptions(feedback));
  const pending = create.isPending || update.isPending;
  const heading = course ? 'Edit course' : 'Create course';

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set('tenantId', tenantId);
    if (course) data.set('courseId', courseId);
    const onSuccess = () => {
      dialog.current?.close();
      toast.success(course ? 'Course updated.' : 'Draft course created.');
    };
    if (course) update.mutate(data, { onSuccess });
    else create.mutate(data, { onSuccess });
  }

  return (
    <>
      <Button variant={course ? 'outline' : 'default'} onClick={() => {
        dialog.current?.querySelector('form')?.reset();
        dialog.current?.showModal();
      }}>{heading}</Button>
      <dialog ref={dialog} aria-labelledby="create-title"
        className="panel m-auto w-[calc(100%-2rem)] max-w-lg max-h-[90dvh] overflow-y-auto !p-6 text-foreground backdrop:bg-black/40">
        <h2 id="create-title">{heading}</h2>
        <form className="mt-5 grid gap-4" onSubmit={submit}>
          <label className="field-label">Course title
            <input name="title" defaultValue={course?.title} className="field" required maxLength={200} />
          </label>
          <label className="field-label">Category (optional)
            <input name="category" className="field" maxLength={80} defaultValue={course?.category ?? ''} />
          </label>
          <label className="field-label">Description (optional)
            <textarea name="description" rows={4} className="field !h-auto" maxLength={4000} defaultValue={course?.description ?? ''} />
          </label>
          <label className="field-label">Course cover (optional)
            <input name="cover" type="file" className="field" accept="image/png,image/jpeg,image/webp" />
            <span className="muted text-xs">PNG, JPEG or WebP up to 2 MB. Defaults to the course initials.</span>
          </label>
          {course?.coverFile && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="removeCover" /> Remove current cover
          </label>}
          {instructors && <label className="field-label">Assigned instructor
            <select className="field" name="instructorId" required>
              <option value="">Select an instructor</option>
              {instructors.map(user => <option key={user.id} value={user.id}>{user.fullName} ({user.email})</option>)}
            </select>
          </label>}
          {instructors?.length === 0 && <p className="muted text-sm">Invite an instructor and wait for them to join first.</p>}
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" disabled={pending} onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button disabled={pending || instructors?.length === 0}>{pending ? 'Saving…' : course ? 'Save changes' : 'Create draft'}</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
