'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { type AcademyId, type Course, type Material } from '~/modules/academy/demo-data';
import { useUpdateCourse } from '~/modules/academy/demo-provider';
import type { CourseDetails, LessonDetails } from '~/modules/courses/courses.dto';
import { CourseStatusPill, Modal, type CourseStatus } from './academy-ui';
import { Icon } from './icon';

type EditorDialog = { kind: 'module' } | { kind: 'lesson'; moduleId: string };
type EditorLesson = Omit<LessonDetails, 'moduleId'> & { id: string; materials?: Pick<Material, 'id' | 'name'>[] };
type EditorModule = { id: string; title: string; lessons: EditorLesson[] };
type EditorCourse = CourseDetails & { id: string; code: string; status: CourseStatus; modules: EditorModule[] };
type AttachmentAction = (moduleId: string, lessonId: string, file: File) => string;

export function CourseEditor({ academyId, course }: { academyId: AcademyId; course: Course }) {
  const updateCourse = useUpdateCourse(academyId, course.id);

  function saveDetails(details: CourseDetails, publish: boolean) {
    updateCourse((current) => ({ ...current, ...details, status: publish ? 'published' : current.status }));
  }

  function addModule(title: string) {
    const id = crypto.randomUUID();
    updateCourse((current) => ({ ...current, modules: [...current.modules, { id, title, lessons: [] }] }));
  }

  function addLesson({ moduleId, ...details }: LessonDetails) {
    const lesson = { ...details, id: crypto.randomUUID(), materials: [] };
    updateCourse((current) => ({ ...current, modules: current.modules.map((module) => module.id === moduleId ? { ...module, lessons: [...module.lessons, lesson] } : module) }));
  }

  function attachMaterial(moduleId: string, lessonId: string, file: File) {
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'pdf' && extension !== 'txt') throw new Error('Choose a PDF or plain text (.txt) file.');
    const material: Material = { id: crypto.randomUUID(), name: file.name, kind: extension === 'pdf' ? 'pdf' : 'text', file };
    updateCourse((current) => ({ ...current, modules: current.modules.map((module) => {
      if (module.id !== moduleId) return module;
      return { ...module, lessons: module.lessons.map((lesson) => lesson.id === lessonId ? { ...lesson, materials: [...lesson.materials, material] } : lesson) };
    }) }));
    return `${file.name} attached for this demo.`;
  }

  return <CourseEditorView course={course} saveDetails={saveDetails} addModule={addModule} addLesson={addLesson} onAttach={attachMaterial} />;
}

export function CourseEditorView({ course, saveDetails, addModule, addLesson, onAttach }: {
  course: EditorCourse;
  saveDetails: (details: CourseDetails, publish: boolean) => void | Promise<void>;
  addModule: (title: string) => void | Promise<void>;
  addLesson: (details: LessonDetails) => void | Promise<void>;
  onAttach?: AttachmentAction;
}) {
  const [dialog, setDialog] = useState<EditorDialog>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submitDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const title = String(data.get('title')).trim();
    const publish = data.get('intent') === 'publish';
    setNotice('');
    if (!title) return setError('Enter a course title.');
    if (publish && !course.modules.some((module) => module.lessons.length)) return setError('Add at least one lesson before publishing.');
    setError('');
    setPending(true);
    try {
      await saveDetails({ title, description: String(data.get('description')).trim() }, publish);
      setNotice(publish ? 'Course published.' : 'Course details saved.');
    } catch {
      setError(publish ? 'Could not publish the course. Try again.' : 'Could not save course details. Try again.');
    } finally {
      setPending(false);
    }
  }

  function closeDialog() {
    if (pending) return;
    setDialogError('');
    setDialog(undefined);
  }

  async function submitContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title')).trim();
    const body = String(data.get('body') ?? '').trim();
    if (!title) return setDialogError('Enter a title.');
    if (dialog.kind === 'lesson' && !body) return setDialogError('Enter the lesson text.');
    const isModule = dialog.kind === 'module';
    setError('');
    setNotice('');
    setDialogError('');
    setPending(true);
    try {
      if (isModule) await addModule(title);
      else await addLesson({ moduleId: dialog.moduleId, title, body, minutes: Number(data.get('minutes')) });
      setNotice(isModule ? 'Module added.' : 'Lesson added.');
      setDialog(undefined);
    } catch {
      setDialogError(isModule ? 'Could not add the module. Try again.' : 'Could not add the lesson. Try again.');
    } finally {
      setPending(false);
    }
  }

  function attachMaterial(moduleId: string, lessonId: string, file: File) {
    setError('');
    setNotice('');
    try {
      setNotice(onAttach?.(moduleId, lessonId, file) ?? '');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not attach the file.');
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(course.code);
      setCopied(true);
    } catch {
      setNotice(`Select and copy this course code: ${course.code}`);
    }
  }

  return (
    <div className="editor-layout">
      <div className="editor-main">
        <form className="panel form-stack" id="course-details" onSubmit={submitDetails}>
          <h2>Course details</h2>
          <label className="field-label">Course title<input required maxLength={90} className="field" name="title" defaultValue={course.title} /></label>
          <label className="field-label">Description<textarea maxLength={360} className="field" rows={3} name="description" defaultValue={course.description} /></label>
          <div><Button variant="outline" name="intent" value="save" disabled={pending}>Save details</Button></div>
        </form>
        <section className="panel course-content-editor" aria-labelledby="course-content-title">
          <div className="section-heading"><h2 id="course-content-title">Course content</h2><Button variant="outline" disabled={pending} onClick={() => setDialog({ kind: 'module' })}><Icon name="plus" size={17} />Add module</Button></div>
          {course.modules.length ? course.modules.map((module) => (
            <ModuleEditor key={module.id} module={module} pending={pending} onAddLesson={() => setDialog({ kind: 'lesson', moduleId: module.id })} onAttach={onAttach ? attachMaterial : undefined} />
          )) : <p className="muted">Add a module to start organizing your lessons.</p>}
        </section>
      </div>
      <aside className="panel editor-publish">
        <h2>Publishing</h2>
        <CourseStatusPill status={course.status} />
        {course.status === 'draft' && <p className="muted">Add a lesson before publishing.</p>}
        <div className="join-code"><span>Course code</span><div><code>{course.code}</code><Button variant="ghost" size="icon" aria-label={copied ? 'Course code copied' : 'Copy course code'} onClick={copyCode}><Icon name={copied ? 'check' : 'copy'} size={16} /></Button></div></div>
        {course.status === 'draft' && <Button form="course-details" type="submit" name="intent" value="publish" disabled={pending}>Publish course<Icon name="arrow" size={16} /></Button>}
        {error && <p className="field-error" role="alert">{error}</p>}
        {notice && <p className="feedback-success" role="status">{notice}</p>}
      </aside>
      {dialog && <Modal title={dialog.kind === 'module' ? 'Add module' : 'Add lesson'} onClose={closeDialog}>
        <form className="modal-body form-stack" onSubmit={submitContent}>
          <label className="field-label">{dialog.kind === 'module' ? 'Module title' : 'Lesson title'}<input className="field" required name="title" maxLength={90} pattern=".*\S.*" /></label>
          {dialog.kind === 'lesson' && <>
            <label className="field-label">Duration in minutes<input className="field" name="minutes" type="number" min={1} max={240} defaultValue={10} required /></label>
            <label className="field-label">Lesson text<textarea className="field" name="body" rows={5} maxLength={5000} required /></label>
          </>}
          {dialogError && <p className="field-error" role="alert">{dialogError}</p>}
          <div className="form-actions"><Button variant="outline" type="button" onClick={closeDialog} disabled={pending}>Cancel</Button><Button disabled={pending}>{pending ? 'Adding…' : dialog.kind === 'module' ? 'Add module' : 'Add lesson'}</Button></div>
        </form>
      </Modal>}
    </div>
  );
}

function ModuleEditor({ module, pending, onAddLesson, onAttach }: { module: EditorModule; pending: boolean; onAddLesson: () => void; onAttach?: (moduleId: string, lessonId: string, file: File) => void }) {
  return (
    <section className="editor-module">
      <h3><Icon name="layers" size={17} />{module.title}</h3>
      {module.lessons.map((lesson) => (
        <details key={lesson.id} className="editable-lesson">
          <summary><Icon name="file" size={17} /><span>{lesson.title}</span><small>{lesson.minutes} min</small><Icon name="down" size={14} /></summary>
          <div className="editable-lesson-body">
            <p>{lesson.body}</p>
            {!!lesson.materials?.length && <ul>{lesson.materials.map((item) => <li key={item.id}><Icon name="file" size={15} />{item.name}</li>)}</ul>}
            {onAttach && <label className="attach-control"><Icon name="upload" size={16} /><span>Attach PDF or text</span>
              <input type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onAttach(module.id, lesson.id, file);
                event.currentTarget.value = '';
              }} />
            </label>}
          </div>
        </details>
      ))}
      <Button variant="ghost" onClick={onAddLesson} disabled={pending}><Icon name="plus" size={16} />Add lesson</Button>
    </section>
  );
}
