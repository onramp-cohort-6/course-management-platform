'use client';

import Link from 'next/link';
import { academiesPath } from '~/modules/super-admin/routes';
import { useParams, useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '~/components/ui/button';
import { academies, isAcademyId, isMode, workspaceUrl, type AcademyId, type CourseTone, type Mode } from '~/modules/academy/demo-data';
import { useDemo } from '~/modules/academy/demo-provider';
import { Modal } from './academy-ui';
import { Icon } from './icon';

type WorkspaceProps = {
  academyId: AcademyId;
  mode: Mode;
  profile: { fullName: string; roleLabel: string } | null;
  children: ReactNode;
};

export function Workspace({ academyId, mode, profile, children }: WorkspaceProps) {
  const { course: courseId } = useParams<{ course?: string }>();
  const { academies: state } = useDemo();
  const [showDemo, setShowDemo] = useState(false);
  const academy = academies[academyId];
  const instructor = mode === 'teach';
  const demoRole = instructor ? 'Instructor' : 'Student';
  const name = profile?.fullName ?? (instructor ? academy.instructor : academy.student);
  const { courses, enrollments } = state[academyId];
  const visibleCourses = instructor ? courses : courses.filter((course) => course.status === 'published' && Object.hasOwn(enrollments, course.id));
  const activeCourse = visibleCourses.find((course) => course.id === courseId);

  return (
    <WorkspaceFrame academyId={academyId} academyName={academy.name} instructor={instructor} name={name}
      roleLabel={profile?.roleLabel ?? demoRole} courses={visibleCourses} courseId={courseId}
      courseUrl={(id) => workspaceUrl(academyId, mode, id)} actions={
        <Button variant="outline" className="demo-trigger" onClick={() => setShowDemo(true)}>
          <Icon name="sliders" size={16} />Demo <span className="demo-role">{demoRole}</span><Icon name="down" size={14} />
        </Button>
      }>
      {children}
      {showDemo && <DemoSwitcher academyId={academyId} mode={mode} courseId={activeCourse?.id} onClose={() => setShowDemo(false)} />}
    </WorkspaceFrame>
  );
}

export function WorkspaceFrame({ academyId, academyName, instructor, name, roleLabel, courses, courseId, courseUrl, accountUrl = '/account', actions, children }: {
  academyId?: string;
  academyName: string;
  instructor: boolean;
  name: string;
  roleLabel: string;
  courses: { id: string; title: string; tone: CourseTone }[];
  courseId?: string;
  courseUrl: (id?: string) => string;
  accountUrl?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const home = courseUrl();
  const label = instructor ? 'Teaching courses' : 'My courses';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();
  const activeCourse = courses.find((course) => course.id === courseId);

  return (
    <div className="academy-shell" data-academy={academyId}>
      <a className="skip-link" href="#academy-content">Skip to content</a>
      <aside className="workspace-sidebar">
        <Link href={home} className="brand-link"><Brand name={academyName} /></Link>
        <nav aria-label="Workspace">
          <Link href={home} className="workspace-nav-link" aria-current={courseId ? undefined : 'page'}>
            <Icon name={instructor ? 'layers' : 'book'} size={19} />{label}
          </Link>
          {courses.length > 0 && <div className="sidebar-courses">
            <h2>{instructor ? 'Course editor' : 'Your courses'}</h2>
            {courses.map((course) => (
              <Link key={course.id} href={courseUrl(course.id)} aria-current={courseId === course.id ? 'page' : undefined}>
                <span className={`course-dot tone-${course.tone}`} />{course.title}
              </Link>
            ))}
          </div>}
        </nav>
        <div className="workspace-profile">
          <span aria-hidden="true" className="avatar">{initials}</span>
          <span><strong>{name}</strong><small>{roleLabel}</small></span>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Link href={home} className="brand-link mobile-brand"><Brand name={academyName} /></Link>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href={home}>{label}</Link>
            {activeCourse && <><Icon name="chevron" size={14} /><span aria-current="page">{activeCourse.title}</span></>}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="ghost"><Link href={accountUrl} prefetch={false}>Account</Link></Button>
            {actions}
          </div>
        </header>
        <main id="academy-content" className="workspace-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}

function Brand({ name }: { name: string }) {
  return <><span className="brand-mark"><Icon name="academy" size={22} /></span><strong>{name}</strong></>;
}

function DemoSwitcher({ academyId, mode, courseId, onClose }: { academyId: AcademyId; mode: Mode; courseId?: string; onClose: () => void }) {
  const router = useRouter();
  const { academies: state } = useDemo();

  function switchView(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const nextAcademy = String(data.get('academy'));
    const nextMode = String(data.get('mode'));
    if (!isAcademyId(nextAcademy) || !isMode(nextMode)) return;
    const stayInCourse = courseId && academyId === nextAcademy && (nextMode === 'teach' || Object.hasOwn(state[nextAcademy].enrollments, courseId));
    const selectedView = new URLSearchParams(window.location.search).get('view');
    onClose();
    router.push(workspaceUrl(nextAcademy, nextMode, stayInCourse ? courseId : undefined, {
      view: stayInCourse && selectedView === 'discussion' ? 'discussion' : undefined,
    }));
  }

  return (
    <Modal title="Switch demo view" onClose={onClose}>
      <form className="modal-body form-stack" onSubmit={switchView}>
        <p className="muted">Try a different academy or role using sample data.</p>
        <label className="field-label">Academy<select className="field" name="academy" defaultValue={academyId}>
          {Object.entries(academies).map(([id, academy]) => <option key={id} value={id}>{academy.name}</option>)}
        </select></label>
        <label className="field-label">View as<select className="field" name="mode" defaultValue={mode}>
          <option value="learn">Student</option><option value="teach">Instructor</option>
        </select></label>
        <div className="form-actions"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button>Switch view <Icon name="arrow" size={16} /></Button></div>
        <Link href={academiesPath} className="text-sm font-semibold text-primary hover:underline">Open Super Admin</Link>
      </form>
    </Modal>
  );
}
