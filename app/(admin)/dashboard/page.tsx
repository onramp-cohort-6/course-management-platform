import Link from 'next/link';
import { getServerCaller } from '~/trpc/server';
import { Icon } from '~/components/academy/icon';
import { requireAdmin } from '~/server/auth/require-admin';

const directories = [
  { role: 'INSTRUCTOR', title: 'Instructors', href: '/dashboard/instructors' },
  { role: 'STUDENT', title: 'Students', href: '/dashboard/students' },
] as const;

export default async function DashboardPage() {
  const { tenant } = await requireAdmin();
  const counts = await getServerCaller().dashboard.counts({ tenantId: tenant.id });

  return (
    <>
      <div className="page-heading"><h1>Dashboard</h1></div>
      <div className="grid gap-5 sm:grid-cols-2">
        {directories.map(({ title, href, role }) => (
          <Link key={href} href={href} className="panel group hover:border-primary">
            <div className="section-heading"><h2>{title}</h2><Icon name="arrow" size={20} /></div>
            <p className="my-3 text-4xl font-bold tracking-tight">{counts[role].members}</p>
            <p className="muted text-sm">{counts[role].invitations} pending invitations</p>
          </Link>
        ))}
      </div>
    </>
  );
}
