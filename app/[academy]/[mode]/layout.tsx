import { notFound } from 'next/navigation';
import { Workspace } from '~/components/academy/workspace';
import { isAcademyId, isMode } from '~/modules/academy/demo-data';
import { accountRoleLabels, getCurrentAccount } from '~/server/auth/accounts';

export default async function WorkspaceLayout({ children, params }: LayoutProps<'/[academy]/[mode]'>) {
  const { academy, mode } = await params;
  if (!isAcademyId(academy) || !isMode(mode)) notFound();

  const authConfigured = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const account = authConfigured ? await getCurrentAccount() : null;
  const profile = account ? { fullName: account.fullName, roleLabel: accountRoleLabels[account.role] } : null;

  return <Workspace academyId={academy} mode={mode} profile={profile}>{children}</Workspace>;
}
