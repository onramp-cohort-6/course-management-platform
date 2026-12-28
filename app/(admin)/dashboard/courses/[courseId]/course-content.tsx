'use client';

import { useState } from 'react';
import { Modal } from '~/components/academy/academy-ui';
import { useOutlineSort } from './outline-sort';
import { DeleteContentDialog, type DeleteTarget } from './delete-content-dialog';
import { LessonPdfs } from './lesson-pdfs';
import { ContentFields } from '~/components/academy/content-fields';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';

import type { Module } from '~/modules/course-content/course-content.dto';

export function CourseContent({ tenantId, courseId, modules, published, editable }: {
  tenantId: string;
  courseId: string;
  modules: Module[];
  published: boolean;
  editable: boolean;
}) {
  const [deletion, setDeletion] = useState<DeleteTarget>();
  const [dialog, setDialog] = useState<
    | { kind: 'module'; item?: Module }
    | { kind: 'lesson'; moduleId: string; item?: Module['lessons'][number] }
  >();
  const sort = useOutlineSort(tenantId, courseId, modules);
  const trpc = useTRPC();
  const router = useRouter();
  const add = useMutation(trpc.courseContent.add.mutationOptions({
    onSuccess: (_, data) => {
      setDialog(undefined);
      toast.success(data.moduleId ? 'Lesson added.' : 'Module added.');
      router.refresh();
    },
    onError: error => {
      const fields = error.data?.zodError?.fieldErrors;
      toast.error(fields?.title?.[0] ?? fields?.content?.[0] ?? fields?.minutes?.[0] ??
        (error.data?.code === 'NOT_FOUND' ? error.message : 'Check the course content and try again.'));
    },
  }));
  const edit = useMutation(trpc.courseContent.edit.mutationOptions({
    onSuccess: (_, input) => {
      setDialog(undefined);
      toast.success(input.kind === 'module' ? 'Module updated.' : 'Lesson updated.');
      router.refresh();
    },
    onError: error => {
      const fields = error.data?.zodError?.fieldErrors;
      toast.error(fields?.title?.[0] ?? fields?.content?.[0] ?? fields?.minutes?.[0] ??
        (error.data?.code === 'CONFLICT' ? error.message : 'Could not update the content. Try again.'));
    },
  }));
  const publish = useMutation(trpc.courseContent.publishLesson.mutationOptions({
    onSuccess: () => {
      toast.success('Lesson published.');
      router.refresh();
    },
    onError: () => toast.error('Could not publish this lesson. Refresh the course and try again.'),
  }));
  const busy = add.isPending || edit.isPending || publish.isPending;
  const pending = busy || sort.saving;
  const title = (dialog?.item ? 'Edit ' : 'Add ') + dialog?.kind;

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || pending) return;
    const data = new FormData(event.currentTarget);
    const base = { tenantId, courseId, title: String(data.get('title')) };
    if (dialog.kind === 'module') {
      if (dialog.item) edit.mutate({ ...base, kind: 'module', moduleId: dialog.item.id });
      else add.mutate({ ...base, moduleId: null });
    } else {
      const lesson = { ...base, moduleId: dialog.moduleId, content: String(data.get('body')), minutes: Number(data.get('minutes')) };
      if (dialog.item) edit.mutate({ ...lesson, kind: 'lesson', lessonId: dialog.item.id });
      else add.mutate(lesson);
    }
  }

  return (
    <section className="panel mb-5">
      <div className="section-heading">
        <h2>Course content</h2>
        {editable && <Button variant="outline" disabled={pending} onClick={() => setDialog({ kind: 'module' })}>
          <Icon name="plus" size={17} /> Add module
        </Button>}
      </div>
      {!modules.length && <p className="muted mt-3 text-sm">No modules yet.</p>}
      {editable && modules.length > 0 && <p id="outline-instructions" className="muted mt-2 text-xs">
        Drag the handles to reorder. Use ↑ or ↓ on a handle, or Ctrl + ↑ / ↓ to move a lesson between modules.
      </p>}
      {sort.feedback}
      {modules.map((item, index) => (
        <section className="editor-module" key={item.id} data-module={item.id} {...sort.rowProps(item.id, index)}>
          <div className="flex flex-wrap items-center gap-1">
            {editable && sort.handle({ id: item.id, title: item.title, parent: null, index }, busy)}
            <h3 className="min-w-24 flex-1 [overflow-wrap:anywhere]"><Icon name="layers" size={17} />{item.title}</h3>
            {editable && <Button size="sm" variant="outline" disabled={pending}
              onClick={() => setDialog({ kind: 'module', item })}>Edit module</Button>}
            {editable && <Button size="sm" variant="outline" className="text-red-700" disabled={pending}
              onClick={() => setDeletion({ module: item })}>Delete module</Button>}
          </div>
          {item.lessons.map((lesson, lessonIndex) => (
            <div key={lesson.id} data-lesson={lesson.id} {...sort.rowProps(lesson.id, lessonIndex)}
              className="mt-1 flex items-start gap-1 rounded-md">
              {editable && sort.handle({ id: lesson.id, title: lesson.title, parent: item.id, index: lessonIndex }, busy || lesson.status === 'ARCHIVED')}
              <details className="editable-lesson min-w-0 flex-1">
                <summary>
                  <Icon name="file" size={17} /><span>{lesson.title}</span>
                  <small>{lesson.minutes} min</small>
                  <small className="capitalize">{lesson.status.toLowerCase()}</small>
                  <Icon name="down" size={14} />
                </summary>
                <div className="editable-lesson-body">
                  <p>{lesson.content}</p>
                  <LessonPdfs tenantId={tenantId} courseId={courseId} lessonId={lesson.id}
                    materials={lesson.materials} editable={editable && lesson.status !== 'ARCHIVED'} />
                  {editable && lesson.status !== 'ARCHIVED' && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" disabled={pending}
                        onClick={() => setDialog({ kind: 'lesson', moduleId: item.id, item: lesson })}>Edit lesson</Button>
                      <Button variant="outline" className="text-red-700" disabled={pending}
                        onClick={() => setDeletion({ module: item, lesson })}>Delete lesson</Button>
                    </div>
                  )}
                  {editable && lesson.status === 'DRAFT' && (
                    <Button className="justify-self-start" disabled={pending}
                      onClick={() => publish.mutate({ tenantId, courseId, lessonId: lesson.id })}>
                      Publish lesson
                    </Button>
                  )}
                </div>
              </details>
            </div>
          ))}
          {editable && <Button variant="ghost" disabled={pending} onClick={() => setDialog({ kind: 'lesson', moduleId: item.id })}>
            <Icon name="plus" size={17} /> Add lesson
          </Button>}
        </section>
      ))}
      {deletion && <DeleteContentDialog tenantId={tenantId} courseId={courseId}
        target={deletion} onClose={() => setDeletion(undefined)}
        publishedCount={published ? modules.flatMap(item => item.lessons).filter(lesson => lesson.status === 'PUBLISHED').length : null} />}
      {dialog && <Modal title={title} onClose={() => { if (!pending) setDialog(undefined); }}>
        <form className="modal-body form-stack" onSubmit={save}>
          <ContentFields kind={dialog.kind} initial={dialog.item} />
          <div className="form-actions">
            <Button variant="outline" type="button" disabled={pending} onClick={() => setDialog(undefined)}>Cancel</Button>
            <Button disabled={pending}>{pending ? 'Saving…' : dialog.item ? 'Save changes' : title}</Button>
          </div>
        </form>
      </Modal>}
    </section>
  );
}
