'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { academies, type AcademyId, type Mode, type Question, type Reply } from '~/modules/academy/demo-data';
import { useAcademy } from '~/modules/academy/demo-provider';
import { EmptyState, Modal } from './academy-ui';
import { Icon } from './icon';

export function Discussion({ academyId, courseId, mode, prefill, clearPrefill }: { academyId: AcademyId; courseId: string; mode: Mode; prefill?: string; clearPrefill: () => void }) {
  const { questions, update } = useAcademy(academyId);
  const [composing, setComposing] = useState(false);
  const instructor = mode === 'teach';
  const author = instructor ? academies[academyId].instructor : academies[academyId].student;
  const threads = questions[courseId] ?? [];

  function closeComposer() {
    setComposing(false);
    clearPrefill();
  }

  function updateThreads(change: (threads: Question[]) => Question[]) {
    update((state) => ({ ...state, questions: { ...state.questions, [courseId]: change(state.questions[courseId] ?? []) } }));
  }

  function newPost(body: string): Reply {
    return { id: crypto.randomUUID(), author, role: instructor ? 'Instructor' : 'Student', body };
  }

  function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get('body')).trim();
    if (!body) return;
    const question = { ...newPost(body), answered: false, replies: [] };
    updateThreads((current) => [question, ...current]);
    closeComposer();
  }

  return (
    <section className="discussion-area" aria-labelledby="discussion-heading">
      <div className="section-heading"><div><h2 id="discussion-heading">Course Q&amp;A</h2><p className="muted">Ask a question or help someone in your class.</p></div>
        {!instructor && <Button onClick={() => setComposing(true)}><Icon name="plus" size={17} />Ask a question</Button>}
      </div>
      {threads.length ? <div className="thread-list">{threads.map((thread) => (
        <Thread
          key={thread.id} question={thread} instructor={instructor}
          onAnswer={() => updateThreads((current) => current.map((item) => item.id === thread.id ? { ...item, answered: true } : item))}
          onReply={(body) => {
            const reply = newPost(body);
            updateThreads((current) => current.map((item) => item.id === thread.id ? { ...item, replies: [...item.replies, reply] } : item));
          }}
        />
      ))}</div> : <EmptyState icon="message" title="No questions yet"><p className="muted">Questions for this course will appear here.</p></EmptyState>}
      {!instructor && (composing || prefill) && <Modal title="Ask a question" onClose={closeComposer}>
        <form className="modal-body form-stack" onSubmit={post}>
          <label className="field-label">Your question<textarea className="field" name="body" defaultValue={prefill} required maxLength={800} rows={4} /></label>
          <div className="form-actions"><Button variant="outline" type="button" onClick={closeComposer}>Cancel</Button><Button>Post question</Button></div>
        </form>
      </Modal>}
    </section>
  );
}

function Thread({ question, instructor, onReply, onAnswer }: { question: Question; instructor: boolean; onReply: (body: string) => void; onAnswer: () => void }) {
  const [replying, setReplying] = useState(false);

  function reply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get('reply')).trim();
    if (!body) return;
    onReply(body);
    setReplying(false);
  }

  return (
    <article className="panel thread">
      <div className="thread-header"><PostAuthor post={question} /><span className={`status-pill ${question.answered ? 'published' : 'draft'}`}>{question.answered ? 'Answered' : 'Open'}</span></div>
      <p className="thread-question">{question.body}</p>
      {question.replies.length > 0 && <ul className="thread-replies">{question.replies.map((post) => <li key={post.id}><PostAuthor post={post} /><p>{post.body}</p></li>)}</ul>}
      {replying ? <form className="form-stack" onSubmit={reply}>
        <label className="field-label">Reply<textarea className="field" name="reply" rows={2} maxLength={800} required /></label>
        <div className="thread-actions"><Button type="button" variant="outline" onClick={() => setReplying(false)}>Cancel</Button><Button>Post reply</Button></div>
      </form> : <div className="thread-actions">
        <Button variant="outline" onClick={() => setReplying(true)}><Icon name="message" size={16} />Reply</Button>
        {instructor && !question.answered && <Button variant="ghost" onClick={onAnswer}><Icon name="check" size={16} />Mark answered</Button>}
      </div>}
    </article>
  );
}

function PostAuthor({ post }: { post: Reply }) {
  return <div className="post-author"><span aria-hidden="true" className="avatar">{post.author.split(' ').map((part) => part[0]).join('')}</span><span><strong>{post.author}</strong><small>{post.role}</small></span></div>;
}
