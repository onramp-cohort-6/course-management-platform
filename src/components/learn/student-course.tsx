'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, Meter, Modal } from '~/components/academy/academy-ui';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { useTRPC } from '~/trpc/react';
import { learnUrl } from './routes';

type CourseProps = { academy: string; courseId: string; lessonId?: string };
type Material = { id: string; title: string; kind: 'TEXT' | 'PDF'; textContent: string | null };

export function StudentCourse({ academy, courseId, lessonId }: CourseProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: course, isPending, isError, refetch } = useQuery(trpc.learning.course.queryOptions({ academy, courseId }));
  const [currentLessonId, setCurrentLessonId] = useState<string>();
  const [preview, setPreview] = useState<Material>();
  const complete = useMutation(trpc.learning.completeLesson.mutationOptions({
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.learning.pathKey() }),
  }));

  if (isPending) return <p role="status" className="muted">Loading course…</p>;
  if (isError) {
    return <div className="panel"><p role="alert" className="mb-3">We couldn’t load this course.</p><Button variant="outline" onClick={() => void refetch()}>Retry</Button></div>;
  }
  if (!course) {
    return <EmptyState icon="book" title="This course is unavailable">
      <p className="muted">It may not be published yet, or you haven’t joined it.</p>
      <Button asChild><Link href={learnUrl(academy)}>Back to my courses</Link></Button>
    </EmptyState>;
  }

  const completed = new Set(course.completedLessonIds);
  const lessons = course.modules.flatMap((module) => module.lessons);
  const lesson = lessons.find((item) => item.id === (lessonId ?? currentLessonId))
    ?? lessons.find((item) => !completed.has(item.id))
    ?? lessons[0];
  const lessonIndex = lesson ? lessons.indexOf(lesson) : -1;
  const nextLesson = lessons[lessonIndex + 1];
  const selectedModule = course.modules.find((module) => module.lessons.some((item) => item.id === lesson?.id));
  const done = lesson ? completed.has(lesson.id) : false;

  function markComplete() {
    if (!lesson) return;
    if (!lessonId) setCurrentLessonId(lesson.id);
    complete.mutate({ academy, lessonId: lesson.id });
  }

  return (
    <>
      <Link href={learnUrl(academy)} className="back-link"><Icon name="back" size={16} />My courses</Link>
      <div className="page-heading course-heading">
        <div><h1>{course.title}</h1>{course.description && <p>{course.description}</p>}</div>
      </div>
      {!lesson ? <EmptyState icon="bookOpen" title="There are no lessons yet" /> : (
        <div className="lesson-layout">
          <details className="panel course-outline" open>
            <summary><h2>Course outline</h2><Icon name="down" size={16} /></summary>
            <div className="outline-body">
              <div className="outline-progress"><p aria-live="polite"><strong>{course.progress.count} of {course.progress.total}</strong> complete</p><Meter value={course.progress.percent} label="Course progress" /></div>
              <nav aria-label="Course lessons">
                {course.modules.map((module) => (
                  <div className="outline-module" key={module.id}>
                    <h3>{module.title}</h3>
                    <span className="module-count" aria-label={`${module.progress.count} of ${module.progress.total} lessons completed`}>{module.progress.count}/{module.progress.total}</span>
                    {module.lessons.map((item) => (
                      <Link key={item.id} href={learnUrl(academy, course.id, { lesson: item.id })} aria-current={item.id === lesson.id ? 'page' : undefined}>
                        <Icon name={completed.has(item.id) ? 'checkCircle' : 'file'} size={16} /><span>{item.title}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </nav>
            </div>
          </details>
          <article className="panel lesson-reader">
            <div className="lesson-meta"><span>{selectedModule?.title}</span><span><Icon name="clock" size={15} />{lesson.minutes} min</span></div>
            <h2>{lesson.title}</h2>
            <div className="lesson-text">{lesson.content.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
            {lesson.materials.length > 0 && <section className="lesson-materials" aria-label="Lesson materials">
              <h3>Materials</h3>
              {lesson.materials.map((material) => material.kind === 'PDF' ? (
                <a key={material.id} className="material-link" download href={'/api/lesson-pdfs/' + material.id}>
                  <Icon name="file" size={18} /><span>{material.title}</span><small>Download PDF</small>
                </a>
              ) : (
                <button className="material-link" key={material.id} onClick={() => setPreview(material)}>
                  <Icon name="file" size={18} /><span>{material.title}</span><Icon name="chevron" size={16} />
                </button>
              ))}
            </section>}
            <footer className="lesson-actions">
              {done ? <span className="lesson-complete" role="status"><Icon name="checkCircle" size={18} />Lesson complete</span>
                : <Button onClick={markComplete} disabled={complete.isPending}><Icon name="check" size={17} />{complete.isPending ? 'Saving…' : 'Mark complete'}</Button>}
              {nextLesson && <Button variant="outline" asChild><Link href={learnUrl(academy, course.id, { lesson: nextLesson.id })}>Next lesson<Icon name="arrow" size={16} /></Link></Button>}
            </footer>
            {complete.isError && <p className="field-error" role="alert">We couldn’t save your progress. Try again.</p>}
          </article>
        </div>
      )}
      {preview && <MaterialPreview material={preview} onClose={() => setPreview(undefined)} />}
    </>
  );
}

function MaterialPreview({ material, onClose }: { material: Material; onClose: () => void }) {
  return (
    <Modal title={material.title} onClose={onClose}>
      <div className="modal-body material-preview">
        {material.textContent
          ? material.textContent.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
          : <p className="muted">This material can’t be previewed yet.</p>}
      </div>
    </Modal>
  );
}
