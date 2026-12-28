'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Modal } from '~/components/academy/academy-ui';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import type { Module } from '~/modules/course-content/course-content.dto';
import { useTRPC } from '~/trpc/react';

export type DeleteTarget = { module: Module; lesson?: Module['lessons'][number] };

export function DeleteContentDialog({ tenantId, courseId, target, onClose, publishedCount }: {
  tenantId: string;
  courseId: string;
  target: DeleteTarget;
  onClose: () => void;
  publishedCount: number | null;
}) {
  const trpc = useTRPC();
  const router = useRouter();
  const { module: group, lesson } = target;
  const kind = lesson ? 'lesson' : 'module';
  const lessons = lesson ? [lesson] : group.lessons;
  const materials = lessons.reduce((total, row) => total + row._count.materials, 0);
  const published = lessons.filter(row => row.status === 'PUBLISHED').length;
  const protectedLessons = lessons.filter(row => row._count.progress > 0);
  const reason = protectedLessons.length
    ? 'Students have completed ' + (lesson ? 'this lesson' : 'one or more lessons in this module') +
      '. Deletion is blocked to preserve their progress, including cancelled enrollments.'
    : lessons.some(row => row.status === 'ARCHIVED')
      ? 'Archived lessons cannot be deleted.'
      : published > 0 && published === publishedCount
        ? 'Publish another lesson outside this selection first. A published course needs at least one published lesson.'
        : null;

  const remove = useMutation(trpc.courseContent.delete.mutationOptions({
    onSuccess: () => {
      onClose();
      toast.success(lesson ? 'Lesson deleted.' : 'Module deleted.');
    },
    onSettled: () => router.refresh(),
  }));
  const blocked = reason || (remove.error?.data?.code === 'CONFLICT' ? remove.error.message : null);
  const pending = remove.isPending;
  const close = () => { if (!pending) onClose(); };
  const action = 'Delete ' + kind;

  return (
    <Modal title={blocked ? 'Cannot delete ' + kind : action + '?'} onClose={close}>
      <div className="modal-body form-stack">
        <strong className="break-words">{lesson?.title ?? group.title}</strong>
        {blocked ? (
          <>
            <p>{blocked}</p>
            {!lesson && protectedLessons.length > 0 && <>
              <p className="text-sm">Move these lessons to another module to keep their progress.</p>
              <ul className="list-disc pl-5 text-sm">
                {protectedLessons.map(row => <li className="break-words" key={row.id}>{row.title}</li>)}
              </ul>
            </>}
          </>
        ) : (
          <>
            <p>This will permanently delete this {kind}
              {!lesson && lessons.length > 0 && ' and ' + lessons.length + (lessons.length === 1 ? ' lesson' : ' lessons')}.
              {materials > 0 && ' It will also remove ' + materials + (materials === 1 ? ' attachment.' : ' attachments.')}
              {' '}This cannot be undone.
            </p>
            {published > 0 && publishedCount !== null && (
              <p className="text-sm">Students will lose access to this content. Course completion counts may change.</p>
            )}
            {remove.isError && <p role="alert" className="field-error">Could not delete this {kind}. Please try again.</p>}
          </>
        )}
        <div className="form-actions">
          <Button type="button" variant="outline" disabled={pending} onClick={close}>{blocked ? 'Close' : 'Cancel'}</Button>
          {!blocked && <Button type="button" className="bg-red-700 hover:bg-red-800" disabled={pending}
            onClick={() => remove.mutate({
              tenantId, courseId, moduleId: group.id,
              target: lesson ? { kind: 'lesson', lessonId: lesson.id } : { kind: 'module', lessonIds: lessons.map(row => row.id) },
            })}>{pending ? 'Deleting…' : action}</Button>}
        </div>
      </div>
    </Modal>
  );
}
