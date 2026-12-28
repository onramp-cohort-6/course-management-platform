'use client';

import { useState } from 'react';
import { LessonPdfs } from './lesson-pdfs';
import { Modal } from '~/components/academy/academy-ui';
import { ContentFields } from '~/components/academy/content-fields';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';

import type { Module } from '~/modules/course-content/course-content.dto';

export function CourseContent({ tenantId, courseId, modules, editable }: {
  tenantId: string;
  courseId: string;
  modules: Module[];
  editable: boolean;
}) {
  const [dialog, setDialog] = useState<{ moduleId: string | null }>();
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
  const publish = useMutation(trpc.courseContent.publishLesson.mutationOptions({
    onSuccess: () => {
      toast.success('Lesson published.');
      router.refresh();
    },
    onError: () => toast.error('Could not publish this lesson. Refresh the course and try again.'),
  }));
  const pending = add.isPending || publish.isPending;
  const kind = dialog?.moduleId ? 'lesson' : 'module';
  const title = kind === 'lesson' ? 'Add lesson' : 'Add module';

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || pending) return;
    const data = new FormData(event.currentTarget);
    const base = { tenantId, courseId, title: String(data.get('title')) };
    if (dialog.moduleId === null) {
      add.mutate({ ...base, moduleId: null });
    } else {
      add.mutate({ ...base, moduleId: dialog.moduleId, content: String(data.get('body')), minutes: Number(data.get('minutes')) });
    }
  }

  return (
    <section className="panel mb-5">
      <div className="section-heading">
        <h2>Course content</h2>
        {editable && <Button variant="outline" disabled={pending} onClick={() => setDialog({ moduleId: null })}>
          <Icon name="plus" size={17} /> Add module
        </Button>}
      </div>
      {!modules.length && <p className="muted mt-3 text-sm">No modules yet.</p>}
      {modules.map(item => (
        <section className="editor-module" key={item.id}>
          <h3><Icon name="layers" size={17} />{item.title}</h3>
          {item.lessons.map(lesson => (
            <details key={lesson.id} className="editable-lesson">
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
                {editable && lesson.status === 'DRAFT' && (
                  <Button className="justify-self-start" disabled={pending}
                    onClick={() => publish.mutate({ tenantId, courseId, lessonId: lesson.id })}>
                    Publish lesson
                  </Button>
                )}
              </div>
            </details>
          ))}
          {editable && <Button variant="ghost" disabled={pending} onClick={() => setDialog({ moduleId: item.id })}>
            <Icon name="plus" size={17} /> Add lesson
          </Button>}
        </section>
      ))}
      {dialog && <Modal title={title} onClose={() => { if (!pending) setDialog(undefined); }}>
        <form className="modal-body form-stack" onSubmit={save}>
          <ContentFields kind={kind} />
          <div className="form-actions">
            <Button variant="outline" type="button" disabled={pending} onClick={() => setDialog(undefined)}>Cancel</Button>
            <Button disabled={pending}>{pending ? 'Saving…' : title}</Button>
          </div>
        </form>
      </Modal>}
    </section>
  );
}
