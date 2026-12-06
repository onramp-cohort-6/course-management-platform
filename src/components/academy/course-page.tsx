'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { assistantExample, courseLessons, getProgress, workspaceUrl, type AcademyId, type Course, type Material, type Mode } from '~/modules/academy/demo-data';
import { useAcademy } from '~/modules/academy/demo-provider';
import { EmptyState, Meter, Modal } from './academy-ui';
import { CourseEditor } from './course-editor';
import { Discussion } from './discussion';
import { Icon } from './icon';

type CourseViewProps = { academyId: AcademyId; mode: Mode; courseId: string; lessonId?: string; discussion: boolean };

export function CoursePage({ courseId, ...props }: CourseViewProps) {
  const { courses, enrollments } = useAcademy(props.academyId);
  const course = courses.find((item) => item.id === courseId);
  const enrolled = Object.hasOwn(enrollments, courseId);
  if (!course || (props.mode === 'learn' && (course.status !== 'published' || !enrolled))) {
    return <EmptyState icon="book" title="This course is unavailable">
      <p className="muted">Go back to see the courses available in this workspace.</p>
      <Button asChild><Link href={workspaceUrl(props.academyId, props.mode)}>Back to courses</Link></Button>
    </EmptyState>;
  }
  return <CourseView key={course.id} {...props} course={course} />;
}

function CourseView({ academyId, mode, course, lessonId, discussion }: Omit<CourseViewProps, 'courseId'> & { course: Course }) {
  const router = useRouter();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [prefill, setPrefill] = useState<string>();
  const [preview, setPreview] = useState<Material>();
  const isStudent = mode === 'learn';
  const lessonPath = workspaceUrl(academyId, mode, course.id, { lesson: lessonId });
  const discussionPath = workspaceUrl(academyId, mode, course.id, { lesson: lessonId, view: 'discussion' });

  return (
    <>
      <Link href={workspaceUrl(academyId, mode)} className="back-link"><Icon name="back" size={16} />{isStudent ? 'My courses' : 'Teaching courses'}</Link>
      <div className="page-heading course-heading">
        <div><h1>{course.title}</h1>{course.description && <p>{course.description}</p>}</div>
        {isStudent && <Button variant="outline" className="assistant-launch" onClick={() => setAssistantOpen(true)}><Icon name="sparkles" size={18} />Course assistant</Button>}
      </div>
      <nav className="course-tabs" aria-label="Course sections">
        <Link href={lessonPath} aria-current={discussion ? undefined : 'page'}><Icon name="bookOpen" size={17} />{isStudent ? 'Lessons' : 'Course editor'}</Link>
        {(isStudent || course.status === 'published') && <Link href={discussionPath} aria-current={discussion ? 'page' : undefined}><Icon name="message" size={17} />Course Q&amp;A</Link>}
      </nav>
      {discussion && (isStudent || course.status === 'published')
        ? <Discussion academyId={academyId} courseId={course.id} mode={mode} prefill={prefill} clearPrefill={() => setPrefill(undefined)} />
        : isStudent
          ? <LessonReader academyId={academyId} course={course} lessonId={lessonId} onMaterial={setPreview} />
          : <CourseEditor academyId={academyId} course={course} />}
      {assistantOpen && <Assistant course={course} onClose={() => setAssistantOpen(false)} onMaterial={setPreview} onEscalate={(question) => {
        setAssistantOpen(false);
        setPrefill(question);
        if (!discussion) router.push(discussionPath);
      }} />}
      {preview && <MaterialPreview material={preview} onClose={() => setPreview(undefined)} />}
    </>
  );
}

function LessonReader({ academyId, course, lessonId, onMaterial }: { academyId: AcademyId; course: Course; lessonId?: string; onMaterial: (material: Material) => void }) {
  const { enrollments, update } = useAcademy(academyId);
  const [currentLessonId, setCurrentLessonId] = useState<string>();
  const completed = enrollments[course.id];
  const lessons = courseLessons(course);
  const lesson = lessons.find((item) => item.id === (lessonId ?? currentLessonId)) ?? lessons.find((item) => !completed.includes(item.id)) ?? lessons[0];
  if (!lesson) return <EmptyState icon="bookOpen" title="There are no lessons yet" />;
  const lessonIndex = lessons.indexOf(lesson);
  const nextLesson = lessons[lessonIndex + 1];
  const selectedModule = course.modules.find((item) => item.lessons.includes(lesson));
  const progress = getProgress(lessons, completed);
  const done = completed.includes(lesson.id);

  function markComplete() {
    if (!lessonId) setCurrentLessonId(lesson.id);
    update((state) => {
      const current = state.enrollments[course.id];
      if (!current || current.includes(lesson.id)) return state;
      return { ...state, enrollments: { ...state.enrollments, [course.id]: [...current, lesson.id] } };
    });
  }

  return (
    <div className="lesson-layout">
      <details className="panel course-outline" open>
        <summary><h2>Course outline</h2><Icon name="down" size={16} /></summary>
        <div className="outline-body">
          <div className="outline-progress"><p aria-live="polite"><strong>{progress.count} of {progress.total}</strong> complete</p><Meter value={progress.percent} label="Course progress" /></div>
          <nav aria-label="Course lessons">
            {course.modules.map((module) => {
              const moduleProgress = getProgress(module.lessons, completed);
              return <div className="outline-module" key={module.id}>
                <h3>{module.title}</h3><span className="module-count" aria-label={`${moduleProgress.count} of ${moduleProgress.total} lessons completed`}>{moduleProgress.count}/{moduleProgress.total}</span>
                {module.lessons.map((item) => <Link key={item.id} href={workspaceUrl(academyId, 'learn', course.id, { lesson: item.id })} aria-current={item.id === lesson.id ? 'page' : undefined}>
                  <Icon name={completed.includes(item.id) ? 'checkCircle' : 'file'} size={16} /><span>{item.title}</span>
                </Link>)}
              </div>;
            })}
          </nav>
        </div>
      </details>
      <article className="panel lesson-reader">
        <div className="lesson-meta"><span>{selectedModule?.title}</span><span><Icon name="clock" size={15} />{lesson.minutes} min</span></div>
        <h2>{lesson.title}</h2>
        <div className="lesson-text">{lesson.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
        {lesson.materials.length > 0 && <section className="lesson-materials" aria-label="Lesson materials">
          <h3>Materials</h3>{lesson.materials.map((material) => <button className="material-link" key={material.id} onClick={() => onMaterial(material)}><Icon name="file" size={18} /><span>{material.name}</span><Icon name="chevron" size={16} /></button>)}
        </section>}
        <footer className="lesson-actions">
          {done ? <span className="lesson-complete" role="status"><Icon name="checkCircle" size={18} />Lesson complete</span>
            : <Button onClick={markComplete}><Icon name="check" size={17} />Mark complete</Button>}
          {nextLesson && <Button variant="outline" asChild><Link href={workspaceUrl(academyId, 'learn', course.id, { lesson: nextLesson.id })}>Next lesson<Icon name="arrow" size={16} /></Link></Button>}
        </footer>
      </article>
    </div>
  );
}

function Assistant({ course, onClose, onMaterial, onEscalate }: { course: Course; onClose: () => void; onMaterial: (material: Material) => void; onEscalate: (question: string) => void }) {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const example = assistantExample(course);
  const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.?!]+$/, '');
  const answer = example && normalize(asked) === normalize(example.question) ? example.material : undefined;

  function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.trim()) {
      setAsked(question.trim());
      setQuestion('');
    }
  }

  return (
    <Modal title="Course assistant" onClose={onClose} sheet>
      <div className="modal-body assistant-body">
        <p className="muted">Try a demo answer based on materials from {course.title}.</p>
        {example && <button className="suggested-question" onClick={() => { setAsked(example.question); setQuestion(''); }}><Icon name="sparkles" size={17} /><span>{example.question}</span><Icon name="arrow" size={15} /></button>}
        {asked && <div className="assistant-conversation" aria-live="polite">
          <p className="asked-question">{asked}</p>
          <div className="assistant-answer"><span className="icon-tile tone-lilac"><Icon name="sparkles" size={18} /></span><div>
            <p>{answer?.excerpt ?? 'I couldn’t find enough information in this course’s materials to answer that.'}</p>
            {answer ? <button className="material-link citation-link" onClick={() => onMaterial(answer)}><Icon name="file" size={15} /><span>{answer.name}</span><Icon name="chevron" size={15} /></button>
              : <Button variant="outline" onClick={() => onEscalate(asked)}><Icon name="message" size={16} />Post to Q&amp;A</Button>}
          </div></div>
        </div>}
        <form className="assistant-form" onSubmit={ask}>
          <label className="field-label">Ask about this course<input className="field" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} placeholder="Type a question…" required /></label>
          <Button disabled={!question.trim()}>Ask <Icon name="arrow" size={16} /></Button>
        </form>
      </div>
    </Modal>
  );
}

function MaterialPreview({ material, onClose }: { material: Material; onClose: () => void }) {
  const [preview, setPreview] = useState<{ text: string } | { pdf: string } | { error: true }>();

  useEffect(() => {
    const file = material.file;
    if (!file) return;
    if (material.kind === 'pdf') {
      const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
      const timer = window.setTimeout(() => setPreview({ pdf: url }), 0);
      return () => { window.clearTimeout(timer); URL.revokeObjectURL(url); };
    }
    let current = true;
    file.text().then((text) => { if (current) setPreview({ text }); }, () => { if (current) setPreview({ error: true }); });
    return () => { current = false; };
  }, [material]);

  return (
    <Modal title={material.name} onClose={onClose}>
      <div className="modal-body material-preview">
        {material.excerpt && <p>{material.excerpt}</p>}
        {material.file && !preview && <p className="muted" role="status">Opening material…</p>}
        {preview && 'text' in preview && <pre>{preview.text || 'This file is empty.'}</pre>}
        {preview && 'pdf' in preview && <>
          <iframe className="material-pdf" title={material.name} src={preview.pdf} />
          <a className="course-action" href={preview.pdf} download={material.name}>Download PDF<Icon name="arrow" size={16} /></a>
        </>}
        {preview && 'error' in preview && <p className="field-error" role="alert">This file couldn’t be opened.</p>}
      </div>
    </Modal>
  );
}
