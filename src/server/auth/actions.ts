'use server';

import { AuthError } from 'next-auth';
import { Prisma } from '@prisma/client';
import { cookies } from 'next/headers';
import { academyCookie, accountAcademies, findLinkedMemberInvitation } from './accounts';
import { redirect } from 'next/navigation';
import { acceptAcademyInvitation, activateInvitedAdmin, createInvitedAccount, findExpiredAdminInvitation, getCurrentAccount, verifySignupEmail, requestAdminReplacement } from './accounts';
import { signIn, signOut } from './config';
import { credentialsSchema, invitationAuthPath, inviteCodeSchema, signupSchema } from './validation';

export type AuthFormState = { error?: string; step?: 'verify' | 'password' | 'requested'; proof?: string } | null;

export async function login(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const result = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  const invalidCredentials = 'Email or password is incorrect.';
  if (!result.success) return { error: invalidCredentials };
  const invite = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  const redirectTo = invite.success ? invitationAuthPath('/signup', invite.data) : '/dashboard';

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

function passwordSetup(formData: FormData) {
  return signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
    inviteCode: formData.get('inviteCode'),
  });
}

function verificationCode(formData: FormData) {
  if (formData.get('action') === 'verify') return String(formData.get('verificationCode') ?? '');
}

function verificationState(formData: FormData, result: { codePending?: boolean; error?: string }): AuthFormState {
  const action = formData.get('action');
  const showCode = result.codePending || action === 'verify' || action === 'resend';
  return { step: showCode ? 'verify' : undefined, error: result.error };
}

export async function signup(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (await getCurrentAccount()) redirect('/account');

  if (formData.get('action') !== 'finish') {
    const email = credentialsSchema.shape.email.safeParse(formData.get('email'));
    const invite = inviteCodeSchema.safeParse(formData.get('inviteCode'));
    if (!email.success || !invite.success) return { error: 'Check your email and invitation code.' };
    if (await findLinkedMemberInvitation(invite.data)) redirect(invitationAuthPath('/signup', invite.data));
    const result = await verifySignupEmail(invite.data, email.data, verificationCode(formData));
    if ('proof' in result && result.proof) return { step: 'password', proof: result.proof };
    return verificationState(formData, result);
  }

  const result = passwordSetup(formData);
  const proof = formData.get('proof');
  if (!result.success) return { ..._state, error: result.error.issues[0].message };

  const outcome = await createInvitedAccount(result.data, typeof proof === 'string' ? proof : '');
  if (outcome === 'invalid_invite') {
    if (proof) return { step: 'verify', error: 'Verification or invitation expired. Request a new code if your invitation is still valid.' };
    return { error: 'This invite code is invalid for this email, expired, or already used.' };
  }
  if (outcome === 'duplicate_email') {
    return { error: 'An account already uses this email. Sign in to accept the invitation.' };
  }

  redirect('/login?created=1');
}

export async function recoverAdminInvitation(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const invite = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  if (!invite.success) return { error: 'This invitation is unavailable.' };
  const result = await requestAdminReplacement(invite.data, verificationCode(formData));
  if ('requested' in result) return { step: 'requested' };
  return verificationState(formData, result);
}

export async function acceptInvitation(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const code = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  if (!code.success) return { error: code.error.issues[0].message };

  const account = await getCurrentAccount();
  if (!account) redirect(invitationAuthPath('/login', code.data));
  if (account.platformRole === 'SUPER_ADMIN') return { error: 'Sign in with the invited academy account to continue.' };

  const membership = await acceptAcademyInvitation(code.data, account);
  if (membership === 'already-member') return { error: 'You already belong to this academy. Ask the academy to change your role separately.' };
  if (!membership) return { error: 'This invite code is invalid for this email, expired, or already used.' };

  await selectAcademy(membership.tenantId);
  redirect(`/account?${new URLSearchParams({
    invitation: membership.alreadyMember ? 'already-member' : 'accepted',
  })}`);
}

export async function activateAdmin(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (await getCurrentAccount()) redirect('/account');
  const result = passwordSetup(formData);
  if (!result.success) return { error: result.error.issues[0].message };
  if (!await activateInvitedAdmin(result.data)) {
    if (await findExpiredAdminInvitation(result.data.inviteCode)) {
      redirect(invitationAuthPath('/signup', result.data.inviteCode) + '&expired=1', 'replace');
    }
    return { error: 'This invitation is unavailable for password setup. Check the email address or sign in if you already set a password.' };
  }

  redirect('/login?activated=1');
}

export async function switchInvitationAccount(formData: FormData) {
  const code = inviteCodeSchema.safeParse(formData.get('inviteCode'));
  await signOut({ redirectTo: invitationAuthPath('/login', code.success ? code.data : undefined) });
}

async function selectAcademy(tenantId: string) {
  (await cookies()).set(academyCookie, tenantId, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/',
  });
}

export async function switchAcademy(tenantId: string) {
  const account = await getCurrentAccount();
  if (!account) redirect('/login');
  const { memberships } = await accountAcademies(account.id);
  const membership = memberships.find(({ tenant }) => tenant.id === tenantId);
  if (membership) {
    await selectAcademy(tenantId);
    if (membership.role === 'ADMIN') redirect('/dashboard');
  }
  redirect('/account');
}

export async function logout() {
  (await cookies()).delete(academyCookie);
  await signOut({ redirectTo: '/login' });
}
