import type { Metadata } from 'next';
import Link from 'next/link';
import { AcceptInvitationForm } from '~/components/auth/accept-invitation-form';
import { AuthForm, PendingRecovery } from '~/components/auth/auth-form';
import { accountRoleLabels, findAvailableInvitation, findLinkedMemberInvitation, findLinkedAdminInvitation, findExpiredAdminInvitation, getCurrentAccount } from '~/server/auth/accounts';
import { invitationAuthPath, inviteCodeSchema } from '~/server/auth/validation';

export const metadata: Metadata = { title: 'Create an account | Course Workspace', referrer: 'no-referrer' };

export default async function SignupPage({ searchParams }: PageProps<'/signup'>) {
  const { invite } = await searchParams;
  const parsed = inviteCodeSchema.safeParse(invite);
  const code = parsed.success ? parsed.data : undefined;
  const account = await getCurrentAccount();

  const expired = code ? await findExpiredAdminInvitation(code) : null;
  if (expired?.recoveryDecision) {
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">Admin invitation request</h1>
        <p className="mt-2" role="status">
          {expired.recoveryDecision === 'APPROVED'
            ? 'Your request was approved. Check your email for the new invitation link.'
            : 'Your request was declined. Contact the Super Admin if you have questions.'}
        </p>
      </>
    );
  }
  if (expired && expired.createdBy.role !== 'SUPER_ADMIN') {
    return <p role="alert">This Admin invitation expired. Ask your academy to resend it.</p>;
  }
  if (expired) {
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">Admin invitation expired</h1>
        <p className="muted mb-5 mt-2">Request a new invitation for {expired.tenant.name}. We’ll verify the original email address before sending your request to the Super Admin.</p>
        {expired.recoveryRequestedAt ? <PendingRecovery />
          : <AuthForm key={code} mode="recover" initialInviteCode={code} />}
      </>
    );
  }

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

  const memberInvite = code ? await findLinkedMemberInvitation(code) : null;
  if (memberInvite?.recipientUser) {
    const { email, passwordHash } = memberInvite.recipientUser;
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">{passwordHash ? 'Accept your invitation' : 'Create your account'}</h1>
        <p className="muted mb-5 mt-2">
          Join {memberInvite.tenant.name} as {accountRoleLabels[memberInvite.role]}.
        </p>
        {passwordHash ? (
          <Link className="font-semibold text-primary hover:underline" href={invitationAuthPath('/login', code)}>
            Sign in to accept
          </Link>
        ) : (
          <AuthForm key={code} mode="signup" initialInviteCode={code} invitedEmail={email} />
        )}
      </>
    );
  }

  if (invite && (!code || !await findAvailableInvitation(code))) {
    return <p role="alert">This invitation is unavailable. Contact your academy for a new invitation.</p>;
  }

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Join an academy</h1>
      <p className="muted mb-5 mt-2">Enter your email and academy invitation code to get a verification code.</p>
      <AuthForm key={code} mode="signup" initialInviteCode={code} />
    </>
  );
}
