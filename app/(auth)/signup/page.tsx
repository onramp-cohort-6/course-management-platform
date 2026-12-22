import type { Metadata } from 'next';
import Link from 'next/link';
import { AcceptInvitationForm } from '~/components/auth/accept-invitation-form';
import { AuthForm } from '~/components/auth/auth-form';
import { accountRoleLabels, findAvailableInvitation, findLinkedAdminInvitation, getCurrentAccount } from '~/server/auth/accounts';
import { invitationAuthPath, inviteCodeSchema } from '~/server/auth/validation';

export const metadata: Metadata = { title: 'Create an account | Course Workspace', referrer: 'no-referrer' };

export default async function SignupPage({ searchParams }: PageProps<'/signup'>) {
  const { invite } = await searchParams;
  const parsed = inviteCodeSchema.safeParse(invite);
  const code = parsed.success ? parsed.data : undefined;
  const account = await getCurrentAccount();

  if (account) {
    const invitation = code ? await findAvailableInvitation(code, account) : null;

    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">Accept an academy invitation</h1>
        <p className="muted mb-2 mt-2">Signed in as {account.email}.</p>
        {invitation && <p className="mb-5">Join {invitation.tenant.name} as {accountRoleLabels[invitation.role]}.</p>}
        <AcceptInvitationForm key={code} code={code} />
      </>
    );
  }

  const adminInvite = code ? await findLinkedAdminInvitation(code) : null;
  if (adminInvite) {
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">{adminInvite.pending ? 'Set your password' : 'Accept your Admin invitation'}</h1>
        <p className="muted mb-5 mt-2">You’ve been invited to join {adminInvite.academyName} as an Admin.</p>
        {adminInvite.pending ? <AuthForm key={code} mode="activate" initialInviteCode={code} /> : (
          <Link className="font-semibold text-primary hover:underline" href={invitationAuthPath('/login', code)}>Sign in to accept</Link>
        )}
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Create an account</h1>
      <p className="muted mb-5 mt-2">Use your academy invite code to create an account.</p>
      <AuthForm key={code} mode="signup" initialInviteCode={code} />
    </>
  );
}
