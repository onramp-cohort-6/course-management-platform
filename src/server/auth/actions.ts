'use server';

import { AuthError } from 'next-auth';
import { Prisma } from '@prisma/client';
import { redirect } from 'next/navigation';
import { acceptAcademyInvitation, activateInvitedAdmin, createInvitedAccount, getCurrentAccount } from './accounts';
import { signIn, signOut } from './config';
import { credentialsSchema, invitationAuthPath, inviteCodeSchema, signupSchema } from './validation';

export type AuthFormState = { error: string } | null;

export async function login(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const result = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  const invalidCredentials = 'Email or password is incorrect.';
  if (!result.success) return { error: invalidCredentials };
  const invite = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  const redirectTo = invite.success ? invitationAuthPath('/signup', invite.data) : '/account';

  try {
    await signIn('credentials', { ...result.data, redirectTo });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (error.type === 'CredentialsSignin') return { error: invalidCredentials };
    const cause = error.cause?.err;
    if (cause instanceof Prisma.PrismaClientInitializationError ||
        (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === 'P1001')) {
      return { error: 'The database is unavailable. Try signing in again after it reconnects.' };
    }
    console.error('Sign-in failed:', error.type);
    return { error: 'Could not sign in. Please try again.' };
  }

  redirect(redirectTo);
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

  const outcome = await createInvitedAccount(result.data);
  if (outcome === 'invalid_invite') {
    return { error: 'This invite code is invalid for this email, expired, or already used.' };
  }
  if (outcome === 'duplicate_email') {
    return { error: 'An account already uses this email. Sign in to accept the invitation.' };
  }

  redirect('/login?created=1');
}

export async function acceptInvitation(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const code = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  if (!code.success) return { error: code.error.issues[0].message };

  const account = await getCurrentAccount();
  if (!account) redirect(invitationAuthPath('/login', code.data));
  if (account.platformRole === 'SUPER_ADMIN') return { error: 'Sign in with the invited academy account to continue.' };

  const membership = await acceptAcademyInvitation(code.data, account);
  if (!membership) return { error: 'This invite code is invalid for this email, expired, or already used.' };

  redirect(`/account?${new URLSearchParams({
    academy: membership.slug,
    invitation: membership.alreadyMember ? 'already-member' : 'accepted',
  })}`);
}

export async function activateAdmin(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (await getCurrentAccount()) redirect('/account');
  const result = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    inviteCode: formData.get('inviteCode'),
  });
  if (!result.success) return { error: result.error.issues[0].message };
  if (!await activateInvitedAdmin(result.data)) {
    return { error: 'This invitation is unavailable for password setup. Check the email address or sign in if you already set a password.' };
  }

  redirect('/login?activated=1');
}

export async function switchInvitationAccount(formData: FormData) {
  const code = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  await signOut({ redirectTo: invitationAuthPath('/login', code.success ? code.data : undefined) });
}

export async function logout() {
  await signOut({ redirectTo: '/login' });
}
