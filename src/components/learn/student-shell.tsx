'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { switchAcademy } from '~/server/auth/actions';
import { useTRPC } from '~/trpc/react';
import { courseTone, learnUrl } from './routes';

type StudentShellProps = {
  academy: { id: string; name: string; slug: string };
  fullName: string;
  children: ReactNode;
};

export function StudentShell({ academy, fullName, children }: StudentShellProps) {
  const trpc = useTRPC();
  const { course: courseId } = useParams<{ course?: string }>();
  const { data: courses = [] } = useQuery(trpc.learning.library.queryOptions({ academy: academy.slug }));
  const home = learnUrl(academy.slug);
  const activeCourse = courses.find((course) => course.id === courseId);
  const initials = fullName.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();

  return (
    <div className="academy-shell" data-academy={academy.slug}>
      <a className="skip-link" href="#academy-content">Skip to content</a>
      <aside className="workspace-sidebar">
        <Link href={home} className="brand-link"><Brand name={academy.name} /></Link>
        <nav aria-label="Workspace">
          <Link href={home} className="workspace-nav-link" aria-current={courseId ? undefined : 'page'}>
            <Icon name="book" size={19} />My courses
          </Link>
          {courses.length > 0 && <div className="sidebar-courses">
            <h2>Your courses</h2>
            {courses.map((course) => (
              <Link key={course.id} href={learnUrl(academy.slug, course.id)} aria-current={courseId === course.id ? 'page' : undefined}>
                <span className={`course-dot tone-${courseTone(course.id)}`} />{course.title}
              </Link>
            ))}
          </div>}
        </nav>
        <div className="workspace-profile">
          <span aria-hidden="true" className="avatar">{initials}</span>
          <span><strong>{fullName}</strong><small>Student</small></span>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Link href={home} className="brand-link mobile-brand"><Brand name={academy.name} /></Link>
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href={home}>My courses</Link>
            {activeCourse && <><Icon name="chevron" size={14} /><span aria-current="page">{activeCourse.title}</span></>}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <form action={switchAcademy.bind(null, academy.id)}>
              <Button type="submit" variant="ghost">Account</Button>
            </form>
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
