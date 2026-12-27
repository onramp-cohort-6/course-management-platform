import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '~/components/auth/auth-form';
import { getCurrentAccount } from '~/server/auth/accounts';
import { invitationAuthPath, inviteCodeSchema } from '~/server/auth/validation';

export const metadata: Metadata = { title: 'Sign in | Course Workspace', referrer: 'no-referrer' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const query = await searchParams;
  const invite = inviteCodeSchema.safeParse(query.invite);
  const code = invite.success ? invite.data : undefined;
  if (await getCurrentAccount()) redirect(code ? invitationAuthPath('/signup', code) : '/dashboard');

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Sign in</h1>
      {query.created === '1' && (
        <p className="feedback-success mb-4" role="status">Account created. Sign in with your email and password.</p>
      )}
      {query.activated === '1' && <p className="feedback-success mb-4" role="status">Your account is approved. Sign in with your new password.</p>}
      {query.error && (
        <p className="field-error mb-4" role="alert">
          {query.error === 'CredentialsSignin' ? 'Email or password is incorrect.' : 'Could not sign in. Please try again.'}
        </p>
      )}
      {code && <p className="muted mb-4">Sign in to accept your academy invitation.</p>}
      <AuthForm key={code} mode="login" initialInviteCode={code} />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href={invitationAuthPath('/signup', code)} className="font-semibold text-primary hover:underline">Use an invitation</Link>
        <Link href="/" className="text-muted-foreground hover:underline">Explore course demo</Link>
      </div>
    </>
  );
}
