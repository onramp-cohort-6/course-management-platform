'use server';

import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';
import { createStudentAccount, getCurrentAccount } from './accounts';
import { signIn, signOut } from './config';
import { credentialsSchema, signupSchema } from './validation';

export type AuthFormState = { error: string } | null;

export async function login(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const result = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  const invalidCredentials = 'Email or password is incorrect.';
  if (!result.success) return { error: invalidCredentials };

  try {
    await signIn('credentials', { ...result.data, redirectTo: '/account' });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (error.type === 'CredentialsSignin') return { error: invalidCredentials };
    console.error('Sign-in failed:', error.type);
    return { error: 'Could not sign in. Please try again.' };
  }

  redirect('/account');
}

export async function signup(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (await getCurrentAccount()) redirect('/account');

  const result = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    inviteCode: formData.get('inviteCode'),
  });
  if (!result.success) return { error: result.error.issues[0].message };

  const outcome = await createStudentAccount(result.data);
  if (outcome === 'invalid_invite') {
    return { error: 'This invite code is invalid, expired, or already used.' };
  }
  if (outcome === 'duplicate_email') {
    return { error: 'An account already uses this email. Sign in or use a different email address.' };
  }

  redirect('/login?created=1');
}

export async function logout() {
  await signOut({ redirectTo: '/login' });
}
