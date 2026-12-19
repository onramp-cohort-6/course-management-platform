import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthForm } from '~/components/auth/auth-form';
import { getCurrentAccount } from '~/server/auth/accounts';

export const metadata: Metadata = { title: 'Create an account | Course Workspace' };

export default async function SignupPage() {
  if (await getCurrentAccount()) redirect('/account');

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Create an account</h1>
      <p className="muted mb-5 mt-2">Use the invite code from your academy to create a student account.</p>
      <AuthForm mode="signup" />
      <p className="mt-5 text-sm">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
      </p>
    </>
  );
}
