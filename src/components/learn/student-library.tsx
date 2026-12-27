'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { EmptyState, Meter, Modal } from '~/components/academy/academy-ui';
import { Icon, type IconName } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import type { Progress } from '~/modules/learning/learning.dto';
import { useTRPC } from '~/trpc/react';
import { courseTone, learnUrl, type CourseTone } from './routes';

const filters = ['All', 'In progress', 'Completed'] as const;
type Filter = typeof filters[number];

type LibraryCourse = {
  id: string;
  title: string;
  category: string | null;
  instructorName: string | null;
  progress: Progress;
  next: { id: string; title: string; minutes: number } | null;
};

export function StudentLibrary({ academy }: { academy: string }) {
  const trpc = useTRPC();
  const { data: courses = [], isPending, isError, refetch } = useQuery(trpc.learning.library.queryOptions({ academy }));
  const [filter, setFilter] = useState<Filter>('All');
  const [showJoin, setShowJoin] = useState(false);
  const featured = courses.find((course) => course.progress.count > 0 && course.next) ?? courses.find((course) => course.next);
  const shown = courses.filter(({ progress }) => filter === 'All' || (filter === 'Completed' ? progress.percent === 100 : progress.percent < 100));

  return (
    <>
      <div className="page-heading">
        <div><h1>My courses</h1><p>Pick up where you left off, or join a new course.</p></div>
        <Button className="page-action" onClick={() => setShowJoin(true)}><Icon name="plus" size={18} />Join a course</Button>
      </div>
      {isPending ? <p role="status" className="muted">Loading your courses…</p> : isError ? (
        <div className="panel"><p role="alert" className="mb-3">We couldn’t load your courses.</p><Button variant="outline" onClick={() => void refetch()}>Retry</Button></div>
      ) : <>
        {featured?.next && <section className="learning-hero" aria-labelledby="featured-course">
          <div className="hero-image" aria-hidden="true" />
          <div className="hero-copy">
            <p className="hero-kicker"><span /> UP NEXT</p>
            <h2 id="featured-course">{featured.title}</h2>
            <p>{featured.next.title} <span className="divider-dot">·</span> {featured.next.minutes} min</p>
            <Button asChild className="hero-button"><Link href={learnUrl(academy, featured.id, { lesson: featured.next.id })}>Continue learning <Icon name="arrow" size={17} /></Link></Button>
          </div>
        </section>}
        {courses.length > 0 && <dl className="stats-grid" aria-label="Learning progress">
          <Stat icon="book" tone="lilac" label="Courses enrolled" value={courses.length} />
          <Stat icon="checkCircle" tone="mint" label="Lessons completed" value={courses.reduce((sum, course) => sum + course.progress.count, 0)} />
          <Stat icon="trophy" tone="peach" label="Courses finished" value={courses.filter((course) => course.progress.total > 0 && course.progress.percent === 100).length} />
        </dl>}
        <section className="course-section" aria-labelledby="your-courses">
          <div className="section-heading">
            <h2 id="your-courses">Your courses</h2>
            {courses.length > 0 && <div className="segmented-control" role="group" aria-label="Filter courses">
              {filters.map((option) => <button key={option} aria-pressed={option === filter} onClick={() => setFilter(option)}>{option}</button>)}
            </div>}
          </div>
          {shown.length > 0 ? <div className="course-grid">
            {shown.map((course) => <CourseCard key={course.id} academy={academy} course={course} />)}
          </div> : <EmptyState icon="book" title={courses.length ? 'No courses match this filter' : 'Your course library is empty'}>
            {courses.length ? <Button variant="outline" onClick={() => setFilter('All')}>Show all courses</Button> : <>
              <p className="muted">Ask your instructor for a course code, then join the course.</p>
              <Button onClick={() => setShowJoin(true)}>Join a course</Button>
            </>}
          </EmptyState>}
        </section>
      </>}
      {showJoin && <JoinCourse academy={academy} onClose={() => setShowJoin(false)} />}
    </>
  );
}

function Stat({ icon, tone, label, value }: { icon: IconName; tone: CourseTone; label: string; value: number }) {
  return <div className="stat-card"><span className={`icon-tile tone-${tone}`}><Icon name={icon} /></span><div><dt>{label}</dt><dd>{value}</dd></div></div>;
}

function CourseCard({ academy, course }: { academy: string; course: LibraryCourse }) {
  const tone = courseTone(course.id);
  const icon = tone === 'lilac' ? 'code' : tone === 'mint' ? 'design' : 'git';
  const { progress } = course;
  const text = progress.total > 0 && progress.percent === 100 ? 'Review course' : progress.count > 0 ? 'Continue course' : 'Start course';
  const href = learnUrl(academy, course.id, { lesson: course.next?.id });
  const meta = [course.instructorName, `${progress.total} ${progress.total === 1 ? 'lesson' : 'lessons'}`].filter(Boolean);

  return (
    <article className="course-card">
      <div className={`course-cover tone-${tone}`}><span>{course.category ?? 'Course'}</span><Icon name={icon} size={38} /></div>
      <div className="course-card-body">
        <h3><Link href={href}>{course.title}</Link></h3>
        <p>{meta.map((item, index) => <span key={index}>{index > 0 && <span className="divider-dot"> · </span>}{item}</span>)}</p>
        <div className="course-card-progress"><div><span>{progress.count} of {progress.total} complete</span><strong>{progress.percent}%</strong></div><Meter value={progress.percent} label={`${course.title} progress`} /></div>
        <Link className="course-action" href={href} aria-label={`${text}: ${course.title}`}>{text}<Icon name="arrow" size={16} /></Link>
      </div>
    </article>
  );
}

function JoinCourse({ academy, onClose }: { academy: string; onClose: () => void }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const join = useMutation(trpc.learning.join.mutationOptions({
    onSuccess: async ({ courseId }) => {
      await queryClient.invalidateQueries({ queryKey: trpc.learning.pathKey() });
      onClose();
      router.push(learnUrl(academy, courseId));
    },
  }));
  const error = join.error?.message;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code')).trim();
    if (code) join.mutate({ academy, code });
  }

  return (
    <Modal title="Join a course" onClose={onClose}>
      <form className="modal-body form-stack" onSubmit={submit}>
        <p className="muted">Enter the course code shared by your instructor.</p>
        <label className="field-label">Course code<input className="field code-input" name="code" placeholder="e.g. JS101" maxLength={24} required autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={() => join.reset()} aria-invalid={Boolean(error)} aria-describedby={error ? 'join-error' : undefined} /></label>
        {error && <p id="join-error" className="field-error" role="alert">{error}</p>}
        <div className="form-actions"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={join.isPending}>{join.isPending ? 'Joining…' : 'Join course'}<Icon name="arrow" size={16} /></Button></div>
      </form>
    </Modal>
  );
}
