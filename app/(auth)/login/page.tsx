import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '~/components/auth/auth-form';
import { getCurrentAccount } from '~/server/auth/accounts';

export const metadata: Metadata = { title: 'Sign in | Course Workspace' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  if (await getCurrentAccount()) redirect('/account');
  const query = await searchParams;

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Sign in</h1>
      {query.created === '1' && (
        <p className="feedback-success mb-4" role="status">Account created. Sign in with your email and password.</p>
      )}
      {query.error && (
        <p className="field-error mb-4" role="alert">
          {query.error === 'CredentialsSignin' ? 'Email or password is incorrect.' : 'Could not sign in. Please try again.'}
        </p>
      )}
      <AuthForm mode="login" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link href="/signup" className="font-semibold text-primary hover:underline">Create an account</Link>
        <Link href="/" className="text-muted-foreground hover:underline">Explore course demo</Link>
      </div>
    </>
  );
}
