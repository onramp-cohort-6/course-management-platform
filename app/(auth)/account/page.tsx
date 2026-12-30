import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerCaller } from '~/trpc/server';
import { TRPCReactProvider } from '~/trpc/react';
import { PublishCourse } from '~/components/academy/publish-course';
import { Button } from '~/components/ui/button';
import { teachingCoursePath } from '~/modules/courses/routes';
import { academiesPath } from '~/modules/super-admin/routes';
import { accountRoleLabels, getCurrentAccount, accountAcademies } from '~/server/auth/accounts';
import { logout, switchAcademy } from '~/server/auth/actions';

export const metadata: Metadata = { title: 'Your account | Course Workspace' };

export default async function AccountPage({ searchParams }: PageProps<'/account'>) {
  const account = await getCurrentAccount();
  if (!account) redirect('/login');
  if (account.platformRole === 'SUPER_ADMIN') redirect(academiesPath);
  const { invitation } = await searchParams;
  const { memberships, active } = await accountAcademies(account.id);

  const teaching = active?.role === 'INSTRUCTOR'
    ? await getServerCaller().courses.assigned({ tenantId: active.tenant.id })
    : [];

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Your account</h1>
      {active && (invitation === 'accepted' || invitation === 'already-member') && (
        <p className="feedback-success mb-4" role="status">
          {invitation === 'accepted'
            ? `You joined ${active.tenant.name}.`
            : `You are already a member of ${active.tenant.name}. Your role is unchanged.`}
        </p>
      )}
      <dl className="grid gap-3 break-words text-sm">
        <div><dt className="muted">Name</dt><dd className="font-semibold">{account.fullName}</dd></div>
        <div><dt className="muted">Email</dt><dd className="font-semibold">{account.email}</dd></div>
        {active && <>
          <div><dt className="muted">Academy</dt><dd className="font-semibold">{active.tenant.name}</dd></div>
          <div><dt className="muted">Role</dt><dd className="font-semibold">{accountRoleLabels[active.role]}</dd></div>
        </>}
      </dl>
      {memberships.length > 1 && (
        <nav aria-label="Your academies" className="mt-5">
          <h2 className="font-semibold">{active ? 'Switch academy' : 'Choose an academy'}</h2>
          <ul className="mt-2 space-y-2">
            {memberships.map(({ tenant, role }) => (
              <li key={tenant.id}>
                <form action={switchAcademy.bind(null, tenant.id)}>
                  <button type="submit"
                  aria-current={active?.tenant.id === tenant.id ? 'page' : undefined}
                  className="flex w-full justify-between gap-3 rounded-md border border-border px-3 py-2 hover:bg-muted aria-[current=page]:bg-muted">
                  <span>{tenant.name}</span><span className="muted">{accountRoleLabels[role]}</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {memberships.length === 0 && <p className="muted mt-5">You haven’t joined an academy yet.</p>}
      {active?.role === 'INSTRUCTOR' && (
        <TRPCReactProvider key={account.id + active.tenant.id}>
          <section className="mt-6">
            <h2>Assigned courses</h2>
            {!teaching.length && <p className="muted mt-2 text-sm">No courses assigned yet.</p>}
            {teaching.map(course => (
              <div key={course.id} className="mt-3 grid gap-2 border-t border-border pt-3 text-sm">
                <strong>{course.title}</strong>
                <span className="muted">{course.status === 'PUBLISHED' ? 'Published · Course code ' + course.courseCode :
                  course.status === 'DRAFT' ? 'Draft' : 'Archived'}</span>
                {course.status === 'DRAFT' && (
                  <PublishCourse tenantId={active.tenant.id} courseId={course.id} ready={course.ready} />
                )}
              </div>
            ))}
          </section>
        </TRPCReactProvider>
      )}
      {active?.role === 'ADMIN' && (
        <Button asChild className="mt-6 w-full">
          <Link href="/dashboard">Admin dashboard</Link>
        </Button>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        {active?.role === 'STUDENT' && <Button asChild><Link href={`/learn/${active.tenant.slug}`}>Open my courses</Link></Button>}
        {active?.role === 'INSTRUCTOR' && <Button asChild><Link href={teachingCoursePath(active.tenant.slug)}>Teaching courses</Link></Button>}
        <Button asChild variant={active?.role === 'STUDENT' || active?.role === 'INSTRUCTOR' ? 'outline' : 'default'}>
          <Link href="/">Open course demo</Link>
        </Button>
        <Button asChild variant="outline"><Link href="/signup">Accept an invitation</Link></Button>
        <form action={logout}>
          <Button type="submit" variant="outline">Sign out</Button>
        </form>
      </div>
    </>
  );
}
