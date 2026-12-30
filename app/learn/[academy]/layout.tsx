import { notFound, redirect } from 'next/navigation';
import { prismaDb } from 'prisma/prismaDb';
import { StudentShell } from '~/components/learn/student-shell';
import { getCurrentAccount } from '~/server/auth/accounts';
import { TRPCReactProvider } from '~/trpc/react';

export const metadata = { title: 'My courses | Course Workspace' };

export default async function StudentLayout({ children, params }: LayoutProps<'/learn/[academy]'>) {
  const { academy } = await params;
  const account = await getCurrentAccount();
  if (!account) redirect('/login');

  const membership = await prismaDb.academyMembership.findFirst({
    where: { userId: account.id, role: 'STUDENT', tenant: { slug: academy } },
    select: { tenant: { select: { id: true, name: true, slug: true } } },
  });
  if (!membership) notFound();

  return (
    <TRPCReactProvider key={account.id}>
      <StudentShell academy={membership.tenant} fullName={account.fullName}>{children}</StudentShell>
    </TRPCReactProvider>
  );
}
