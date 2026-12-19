'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '~/components/ui/button';
import { academies, courseLessons, getProgress, workspaceUrl, type AcademyId, type Course } from '~/modules/academy/demo-data';
import { useAcademy } from '~/modules/academy/demo-provider';
import { EmptyState, Meter, Modal } from './academy-ui';
import { Icon, type IconName } from './icon';

const filters = ['All', 'In progress', 'Completed'] as const;
type Filter = typeof filters[number];

export function CourseLibrary({ academyId }: { academyId: AcademyId }) {
  const { courses, enrollments } = useAcademy(academyId);
  const [filter, setFilter] = useState<Filter>('All');
  const [showJoin, setShowJoin] = useState(false);
  const entries = courses.filter((course) => course.status === 'published' && Object.hasOwn(enrollments, course.id)).map((course) => {
    const lessons = courseLessons(course);
    const completed = enrollments[course.id];
    return { course, progress: getProgress(lessons, completed), next: lessons.find((lesson) => !completed.includes(lesson.id)) };
  });
  const featured = entries.find((entry) => entry.progress.count > 0 && entry.next) ?? entries.find((entry) => entry.next);
  const shown = entries.filter(({ progress }) => filter === 'All' || (filter === 'Completed' ? progress.percent === 100 : progress.percent < 100));

  return (
    <>
      <div className="page-heading">
        <div><h1>My courses</h1><p>Pick up where you left off, or join a new course.</p></div>
        <Button className="page-action" onClick={() => setShowJoin(true)}><Icon name="plus" size={18} />Join a course</Button>
      </div>
      {featured?.next && <section className="learning-hero" aria-labelledby="featured-course">
        <div className="hero-image" aria-hidden="true" />
        <div className="hero-copy">
          <p className="hero-kicker"><span /> UP NEXT</p>
          <h2 id="featured-course">{featured.course.title}</h2>
          <p>{featured.next.title} <span className="divider-dot">·</span> {featured.next.minutes} min</p>
          <Button asChild className="hero-button"><Link href={workspaceUrl(academyId, 'learn', featured.course.id, { lesson: featured.next.id })}>Continue learning <Icon name="arrow" size={17} /></Link></Button>
        </div>
      </section>}
      {entries.length > 0 && <dl className="stats-grid" aria-label="Learning progress">
        <Stat icon="book" tone="lilac" label="Courses enrolled" value={entries.length} />
        <Stat icon="checkCircle" tone="mint" label="Lessons completed" value={entries.reduce((sum, entry) => sum + entry.progress.count, 0)} />
        <Stat icon="trophy" tone="peach" label="Courses finished" value={entries.filter((entry) => entry.progress.percent === 100).length} />
      </dl>}
      <section className="course-section" aria-labelledby="your-courses">
        <div className="section-heading">
          <h2 id="your-courses">Your courses</h2>
          {entries.length > 0 && <div className="segmented-control" role="group" aria-label="Filter courses">
            {filters.map((option) => <button key={option} aria-pressed={option === filter} onClick={() => setFilter(option)}>{option}</button>)}
          </div>}
        </div>
        {shown.length > 0 ? <div className="course-grid">
          {shown.map(({ course, progress, next }) => <CourseCard key={course.id} course={course} academyId={academyId} progress={progress} nextId={next?.id} />)}
        </div> : <EmptyState icon="book" title={entries.length ? 'No courses match this filter' : 'Your course library is empty'}>
          {entries.length ? <Button variant="outline" onClick={() => setFilter('All')}>Show all courses</Button> : <Button onClick={() => setShowJoin(true)}>Join a course</Button>}
        </EmptyState>}
      </section>
      {showJoin && <JoinCourse academyId={academyId} onClose={() => setShowJoin(false)} />}
    </>
  );
}

function Stat({ icon, tone, label, value }: { icon: IconName; tone: Course['tone']; label: string; value: number }) {
  return <div className="stat-card"><span className={`icon-tile tone-${tone}`}><Icon name={icon} /></span><div><dt>{label}</dt><dd>{value}</dd></div></div>;
}

function CourseCard({ course, academyId, progress, nextId }: { course: Course; academyId: AcademyId; progress: ReturnType<typeof getProgress>; nextId?: string }) {
  const icon = course.tone === 'lilac' ? 'code' : course.tone === 'mint' ? 'design' : 'git';
  const text = progress.percent === 100 ? 'Review course' : progress.count > 0 ? 'Continue course' : 'Start course';
  const href = workspaceUrl(academyId, 'learn', course.id, { lesson: nextId });
  return (
    <article className="course-card">
      <div className={`course-cover tone-${course.tone}`}><span>{course.category}</span><Icon name={icon} size={38} /></div>
      <div className="course-card-body">
        <h3><Link href={href}>{course.title}</Link></h3>
        <p>{academies[academyId].instructor} <span className="divider-dot">·</span> {progress.total} {progress.total === 1 ? 'lesson' : 'lessons'}</p>
        <div className="course-card-progress"><div><span>{progress.count} of {progress.total} complete</span><strong>{progress.percent}%</strong></div><Meter value={progress.percent} label={`${course.title} progress`} /></div>
        <Link className="course-action" href={href} aria-label={`${text}: ${course.title}`}>{text}<Icon name="arrow" size={16} /></Link>
      </div>
    </article>
  );
}

function JoinCourse({ academyId, onClose }: { academyId: AcademyId; onClose: () => void }) {
  const { courses, enrollments, update } = useAcademy(academyId);
  const [error, setError] = useState('');
  const router = useRouter();

  function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code')).trim().toUpperCase();
    const course = courses.find((item) => item.code === code && item.status === 'published');
    if (!course) return setError('We couldn’t find an available course with that code in this academy.');
    if (Object.hasOwn(enrollments, course.id)) return setError('You’re already enrolled in this course. Open it from My courses.');
    update((state) => Object.hasOwn(state.enrollments, course.id) ? state : ({ ...state, enrollments: { ...state.enrollments, [course.id]: [] } }));
    onClose();
    router.push(workspaceUrl(academyId, 'learn', course.id));
  }

  return (
    <Modal title="Join a course" onClose={onClose}>
      <form className="modal-body form-stack" onSubmit={join}>
        <p className="muted">Enter the course code shared by your instructor at {academies[academyId].name}.</p>
        <label className="field-label">Course code<input className="field code-input" name="code" placeholder="e.g. API101" maxLength={24} required autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={() => setError('')} aria-invalid={Boolean(error)} aria-describedby={error ? 'join-error' : undefined} /></label>
        {error && <p id="join-error" className="field-error" role="alert">{error}</p>}
        <div className="form-actions"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button>Join course<Icon name="arrow" size={16} /></Button></div>
      </form>
    </Modal>
  );
}
