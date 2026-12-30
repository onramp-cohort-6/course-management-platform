import { notFound, redirect } from 'next/navigation';
import { InstructorWorkspace } from '~/components/academy/instructor-courses';
import { findTeachingAcademy } from '~/modules/instructor-courses/instructor-courses.service';
import { getCurrentAccount } from '~/server/auth/accounts';
import { TRPCReactProvider } from '~/trpc/react';

export const metadata = { title: 'Teaching courses | Course Workspace' };

export default async function TeachingLayout({ children, params }: LayoutProps<'/teach/[academy]'>) {
  const { academy } = await params;
  const account = await getCurrentAccount();
  if (!account) redirect('/login');
  const tenant = await findTeachingAcademy(account.id, academy);
  if (!tenant) notFound();

  return <TRPCReactProvider key={`${account.id}:${tenant.id}`}>
    <InstructorWorkspace academy={tenant.slug} academyName={tenant.name} name={account.fullName}>
      {children}
    </InstructorWorkspace>
  </TRPCReactProvider>;
}
