import { notFound } from 'next/navigation';
import { Workspace } from '~/components/academy/workspace';
import { isAcademyId, isMode } from '~/modules/academy/demo-data';
import { accountRoleLabels, findAcademyMembership, getCurrentAccount } from '~/server/auth/accounts';

export default async function WorkspaceLayout({ children, params }: LayoutProps<'/[academy]/[mode]'>) {
  const { academy, mode } = await params;
  if (!isAcademyId(academy) || !isMode(mode)) notFound();

  const authConfigured = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  const account = authConfigured ? await getCurrentAccount() : null;
  const membership = account && !account.platformRole ? await findAcademyMembership(account.id, academy) : null;
  const role = account?.platformRole ?? membership?.role;
  const profile = account && role ? { fullName: account.fullName, roleLabel: accountRoleLabels[role] } : null;

  return <Workspace academyId={academy} mode={mode} profile={profile}>{children}</Workspace>;
}
