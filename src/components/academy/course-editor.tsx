'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { courseLessons, type AcademyId, type Course, type Lesson, type Material, type Module } from '~/modules/academy/demo-data';
import { useUpdateCourse } from '~/modules/academy/demo-provider';
import { Modal } from './academy-ui';
import { Icon } from './icon';

type EditorDialog = { kind: 'module' } | { kind: 'lesson'; moduleId: string };

export function CourseEditor({ academyId, course }: { academyId: AcademyId; course: Course }) {
  const updateCourse = useUpdateCourse(academyId, course.id);
  const [dialog, setDialog] = useState<EditorDialog>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    const title = String(data.get('title')).trim();
    const publish = data.get('intent') === 'publish';
    if (!title) return setError('Enter a course title.');
    if (publish && !courseLessons(course).length) return setError('Add at least one lesson before publishing.');
    updateCourse((current) => ({ ...current, title, description: String(data.get('description')).trim(), status: publish ? 'published' : current.status }));
    setError('');
    setNotice(publish ? `Course published. Students can join with ${course.code}.` : 'Course details saved.');
  }

  function addContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog) return;
    const data = new FormData(event.currentTarget);
    const title = String(data.get('title')).trim();
    if (!title) return;
    const id = crypto.randomUUID();
    if (dialog.kind === 'module') {
      updateCourse((current) => ({ ...current, modules: [...current.modules, { id, title, lessons: [] }] }));
      setNotice('Module added.');
    } else {
      const body = String(data.get('body')).trim();
      if (!body) return;
      const lesson: Lesson = { id, title, body, minutes: Number(data.get('minutes')), materials: [] };
      updateCourse((current) => ({ ...current, modules: current.modules.map((module) => module.id === dialog.moduleId ? { ...module, lessons: [...module.lessons, lesson] } : module) }));
      setNotice('Lesson added.');
    }
    setError('');
    setDialog(undefined);
  }

  function attachMaterial(moduleId: string, lessonId: string, file?: File) {
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (extension !== 'pdf' && extension !== 'txt') return setError('Choose a PDF or plain text (.txt) file.');
    const material: Material = { id: crypto.randomUUID(), name: file.name, kind: extension === 'pdf' ? 'pdf' : 'text', file };
    updateCourse((current) => ({ ...current, modules: current.modules.map((module) => {
      if (module.id !== moduleId) return module;
      return { ...module, lessons: module.lessons.map((lesson) => lesson.id === lessonId ? { ...lesson, materials: [...lesson.materials, material] } : lesson) };
    }) }));
    setError('');
    setNotice(`${file.name} attached for this demo.`);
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
        <form className="panel form-stack" id="course-details" onSubmit={saveDetails}>
          <h2>Course details</h2>
          <label className="field-label">Course title<input required maxLength={90} className="field" name="title" defaultValue={course.title} /></label>
          <label className="field-label">Description<textarea maxLength={360} className="field" rows={3} name="description" defaultValue={course.description} /></label>
          <div><Button variant="outline" name="intent" value="save">Save details</Button></div>
        </form>
        <section className="panel course-content-editor" aria-labelledby="course-content-title">
          <div className="section-heading"><h2 id="course-content-title">Course content</h2><Button variant="outline" onClick={() => setDialog({ kind: 'module' })}><Icon name="plus" size={17} />Add module</Button></div>
          {course.modules.length ? course.modules.map((module) => (
            <EditorModule key={module.id} module={module} onAddLesson={() => setDialog({ kind: 'lesson', moduleId: module.id })} onAttach={attachMaterial} />
          )) : <p className="muted">Add a module to start organizing your lessons.</p>}
        </section>
      </div>
      <aside className="panel editor-publish">
        <h2>Publishing</h2>
        <span className={`status-pill ${course.status}`}>{course.status === 'draft' ? 'Draft' : 'Published'}</span>
        <p className="muted">{course.status === 'draft' ? 'Publish to let students enroll with this code.' : 'Share this code with students in your academy.'}</p>
        <div className="join-code"><span>Course code</span><div><code>{course.code}</code><Button variant="ghost" size="icon" aria-label={copied ? 'Course code copied' : 'Copy course code'} onClick={copyCode}><Icon name={copied ? 'check' : 'copy'} size={16} /></Button></div></div>
        {course.status === 'draft' && <Button form="course-details" type="submit" name="intent" value="publish">Publish course<Icon name="arrow" size={16} /></Button>}
        {error && <p className="field-error" role="alert">{error}</p>}
        {notice && <p className="feedback-success" role="status">{notice}</p>}
      </aside>
      {dialog && <Modal title={dialog.kind === 'module' ? 'Add module' : 'Add lesson'} onClose={() => setDialog(undefined)}>
        <form className="modal-body form-stack" onSubmit={addContent}>
          <label className="field-label">{dialog.kind === 'module' ? 'Module title' : 'Lesson title'}<input className="field" required name="title" maxLength={90} pattern=".*\S.*" /></label>
          {dialog.kind === 'lesson' && <>
            <label className="field-label">Duration in minutes<input className="field" name="minutes" type="number" min={1} max={240} defaultValue={10} required /></label>
            <label className="field-label">Lesson text<textarea className="field" name="body" rows={5} maxLength={5000} required /></label>
          </>}
          <div className="form-actions"><Button variant="outline" type="button" onClick={() => setDialog(undefined)}>Cancel</Button><Button>{dialog.kind === 'module' ? 'Add module' : 'Add lesson'}</Button></div>
        </form>
      </Modal>}
    </div>
  );
}

function EditorModule({ module, onAddLesson, onAttach }: { module: Module; onAddLesson: () => void; onAttach: (moduleId: string, lessonId: string, file?: File) => void }) {
  return (
    <section className="editor-module">
      <h3><Icon name="layers" size={17} />{module.title}</h3>
      {module.lessons.map((lesson) => (
        <details key={lesson.id} className="editable-lesson">
          <summary><Icon name="file" size={17} /><span>{lesson.title}</span><small>{lesson.minutes} min</small><Icon name="down" size={14} /></summary>
          <div className="editable-lesson-body">
            <p>{lesson.body}</p>
            {lesson.materials.length > 0 && <ul>{lesson.materials.map((item) => <li key={item.id}><Icon name="file" size={15} />{item.name}</li>)}</ul>}
            <label className="attach-control"><Icon name="upload" size={16} /><span>Attach PDF or text</span>
              <input type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={(event) => {
                onAttach(module.id, lesson.id, event.target.files?.[0]);
                event.currentTarget.value = '';
              }} />
            </label>
          </div>
        </details>
      ))}
      <Button variant="ghost" onClick={onAddLesson}><Icon name="plus" size={16} />Add lesson</Button>
    </section>
  );
}
