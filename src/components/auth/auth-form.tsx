'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { activateAdmin, login, signup, recoverAdminInvitation } from '~/server/auth/actions';
import { invitationAuthPath, maximumPasswordLength, minimumPasswordLength } from '~/server/auth/validation';

export function PendingRecovery() {
  return (
    <div className="form-stack">
      <p role="status">Your request is awaiting Super Admin approval.</p>
      <Button variant="outline" onClick={() => window.location.reload()}>Check request status</Button>
    </div>
  );
}

export function AuthForm({ mode, initialInviteCode = '', invitedEmail }: { mode: 'login' | 'signup' | 'activate' | 'recover'; initialInviteCode?: string; invitedEmail?: string }) {
  const recovering = mode === 'recover';
  const registering = mode === 'signup' || mode === 'activate';
  const activating = mode === 'activate';
  const actions = { login, signup, activate: activateAdmin, recover: recoverAdminInvitation };
  const [state, submit, pending] = useActionState(actions[mode], null);
  const [visible, setVisible] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(invitedEmail ?? '');
  const [inviteCode, setInviteCode] = useState(initialInviteCode);

  const verifying = state?.step === 'verify';
  const verified = state?.step === 'password' || Boolean(invitedEmail);

  const setup = activating || verified;
  const submitLabel = {
    login: 'Sign in',
    activate: 'Set password and accept',
    signup: verified ? 'Set password and join' : 'Verify email',
    recover: verifying ? 'Verify and request invitation' : 'Send verification code',
  }[mode];
  if (state?.step === 'requested') {
    return <PendingRecovery />;
  }

  return (
    <form action={submit} className="form-stack" aria-busy={pending}>
      {(!registering || activating || invitedEmail) && initialInviteCode && <input type="hidden" name="inviteCode" value={initialInviteCode} />}
      {setup && (
        <label className="field-label">
          Full name
          <input className="field" name="fullName" autoComplete="name" required maxLength={100}
            value={fullName} onChange={(event) => setFullName(event.target.value)} />
        </label>
      )}
      {!recovering && <label className="field-label">
        Email
        <input readOnly={verifying || verified} className="field" type="email" name="email" autoComplete="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>}
      {registering && !activating && !invitedEmail && (
        <label className="field-label">
          Invite code
          <input readOnly={verifying || verified} className="field" name="inviteCode" autoComplete="off" autoCapitalize="off" spellCheck={false}
            required value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} />
        </label>
      )}
      {verifying ? (
        <label className="field-label">
          Enter the six-digit code sent to your email
          <input className="field" name="verificationCode" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{6}" required />
        </label>
      ) : (setup || mode === 'login') && (
        <div>
          {state?.proof && <input type="hidden" name="proof" value={state.proof} />}
          <label className="field-label" htmlFor="password">
            {verified ? 'Set your password' : 'Password'}
          </label>
          <div className="relative">
            <input id="password" className="field !pr-11 [&::-ms-reveal]:hidden" type={visible ? 'text' : 'password'}
              name="password" required maxLength={maximumPasswordLength}
              minLength={registering ? minimumPasswordLength : undefined}
              autoComplete={registering ? 'new-password' : 'current-password'}
              aria-describedby={registering ? 'password-hint' : undefined} />
            <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-primary"
              aria-label={visible ? 'Hide password' : 'Show password'} aria-controls="password"
              onClick={() => setVisible(value => !value)}>
              <Icon name={visible ? 'eyeOff' : 'eye'} />
            </button>
          </div>
          {registering && <p id="password-hint" className="muted mt-1">Use at least {minimumPasswordLength} characters.</p>}
        </div>
      )}
      {state?.error && <p className="field-error" role="alert">{state.error}</p>}
      <Button type="submit" name="action" value={verifying ? 'verify' : verified ? 'finish' : 'submit'} className="mt-1 h-10" disabled={pending}>
        {pending ? 'Please wait…' : submitLabel}
      </Button>
      {verifying && <Button type="submit" name="action" value="resend" formNoValidate disabled={pending} variant="outline">
        Resend code
      </Button>}
      {registering && (
        <p className="text-sm">
          Already have an account?{' '}
          <Link href={invitationAuthPath('/login', inviteCode)} className="font-semibold text-primary hover:underline">Sign in</Link>
        </p>
      )}
    </form>
  );
}
