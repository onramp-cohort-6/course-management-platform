import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '~/components/ui/button';
import { accountRoleLabels, getCurrentAccount } from '~/server/auth/accounts';
import { logout } from '~/server/auth/actions';

export const metadata: Metadata = { title: 'Your account | Course Workspace' };

export default async function AccountPage() {
  const account = await getCurrentAccount();
  if (!account) redirect('/login');

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Your account</h1>
      <dl className="grid gap-3 break-words text-sm">
        <div><dt className="muted">Name</dt><dd className="font-semibold">{account.fullName}</dd></div>
        <div><dt className="muted">Email</dt><dd className="font-semibold">{account.email}</dd></div>
        <div><dt className="muted">Academy</dt><dd className="font-semibold">{account.tenant?.name ?? 'Platform'}</dd></div>
        <div><dt className="muted">Role</dt><dd className="font-semibold">{accountRoleLabels[account.role]}</dd></div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild><Link href="/">Open course demo</Link></Button>
        <form action={logout}>
          <Button type="submit" variant="outline">Sign out</Button>
        </form>
      </div>
    </>
  );
}
