import Link from 'next/link';
import { getServerCaller } from '~/trpc/server';
import { Icon } from '~/components/academy/icon';
import { requireAdmin } from '~/server/auth/require-admin';

const directories = [
  { role: 'ADMIN', title: 'Admins', href: '/dashboard/admins' },
  { role: 'INSTRUCTOR', title: 'Instructors', href: '/dashboard/instructors' },
  { role: 'STUDENT', title: 'Students', href: '/dashboard/students' },
] as const;

const metrics = [
  { key: 'totalCourses', title: 'Total courses', icon: 'layers' },
  { key: 'publishedCourses', title: 'Published courses', icon: 'bookOpen' },
  { key: 'enrollments', title: 'Active enrollments', icon: 'academy' },
  { key: 'completions', title: 'Completions', icon: 'trophy' },
] as const;

export default async function DashboardPage() {
  const { tenant } = await requireAdmin();
  const counts = await getServerCaller().dashboard.counts({ tenantId: tenant.id });

  return (
    <>
      <div className="page-heading"><h1>Dashboard</h1></div>
      <section aria-labelledby="course-overview">
        <div className="section-heading">
          <h2 id="course-overview">Course overview</h2>
          <Link href="/dashboard/courses" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            View all <Icon name="arrow" size={16} />
          </Link>
        </div>
        <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {metrics.map(({ key, title, icon }) => (
            <div key={key} className="panel flex flex-col justify-between gap-4 !p-4">
              <dt className="flex flex-wrap items-center gap-2 text-sm font-medium">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon name={icon} size={18} />
                </span>
                {title}
              </dt>
              <dd className="text-3xl font-bold tabular-nums tracking-tight">{counts[key]}</dd>
            </div>
          ))}
        </dl>
        <p className="muted mt-3">Each active enrollment counts as one completion when the student finishes all published lessons.</p>
      </section>
      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        <section className="panel" aria-labelledby="members">
          <div className="section-heading">
            <h2 id="members">Members</h2>
            <Icon name="academy" className="text-primary" />
          </div>
          <div className="divide-y divide-border">
            {directories.map(({ role, title, href }) => (
              <Link key={role} href={href} className="flex items-center gap-3 py-3 text-sm hover:text-primary">
                <span className="flex-1">{title}</span>
                <strong className="text-lg tabular-nums">{counts[role].members}</strong>
                <Icon name="arrow" size={16} />
              </Link>
            ))}
          </div>
        </section>
        <section className="panel" aria-labelledby="invitations">
          <div className="section-heading">
            <h2 id="invitations">Pending invitations</h2>
            <Icon name="clock" className="text-primary" />
          </div>
          <p className="text-4xl font-bold tabular-nums tracking-tight">{counts.pendingInvitations}</p>
          <p className="muted mt-1">{counts.pendingInvitations ? 'Awaiting acceptance' : 'No invitations awaiting acceptance'}</p>
          <div className="mt-5 grid grid-cols-3 divide-x divide-border border-t border-border pt-4">
            {directories.map(({ role, title, href }) => (
              <Link key={role} href={href} className="grid gap-1 text-center text-xs hover:text-primary sm:text-sm">
                <strong className="text-lg tabular-nums">{counts[role].invitations}</strong>
                {title}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
