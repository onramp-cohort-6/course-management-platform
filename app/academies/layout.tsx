import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { SuperAdminWorkspace } from '~/components/super-admin/workspace';
import { getCurrentAccount } from '~/server/auth/accounts';
import { TRPCReactProvider } from '~/trpc/react';

export const metadata = { title: 'Super Admin | Course Workspace' };

export default async function Layout({ children }: { children: ReactNode }) {
  const account = await getCurrentAccount();
  if (!account) redirect('/login');
  if (account.platformRole !== 'SUPER_ADMIN') redirect('/account');

  return <TRPCReactProvider key={account.id}><SuperAdminWorkspace>{children}</SuperAdminWorkspace></TRPCReactProvider>;
}
