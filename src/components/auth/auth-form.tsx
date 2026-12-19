'use client';

import { useActionState, useState } from 'react';
import { Button } from '~/components/ui/button';
import { login, signup } from '~/server/auth/actions';
import { maximumPasswordLength, minimumPasswordLength } from '~/server/auth/validation';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const registering = mode === 'signup';
  const [state, submit, pending] = useActionState(registering ? signup : login, null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  return (
    <form action={submit} className="form-stack" aria-busy={pending}>
      {registering && (
        <label className="field-label">
          Full name
          <input className="field" name="fullName" autoComplete="name" required maxLength={100}
            value={fullName} onChange={(event) => setFullName(event.target.value)} />
        </label>
      )}
      <label className="field-label">
        Email
        <input className="field" type="email" name="email" autoComplete="email" required maxLength={254}
          value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {registering && (
        <label className="field-label">
          Invite code
          <input className="field" name="inviteCode" autoComplete="off" autoCapitalize="off" spellCheck={false}
            required value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} />
        </label>
      )}
      <div>
        <label className="field-label">
          Password
          <input className="field" type="password" name="password" required maxLength={maximumPasswordLength}
            minLength={registering ? minimumPasswordLength : undefined}
            autoComplete={registering ? 'new-password' : 'current-password'}
            aria-describedby={registering ? 'password-hint' : undefined} />
        </label>
        {registering && <p id="password-hint" className="muted mt-1">Use at least {minimumPasswordLength} characters.</p>}
      </div>
      {state?.error && <p className="field-error" role="alert">{state.error}</p>}
      <Button type="submit" className="mt-1 h-10" disabled={pending}>
        {registering
          ? (pending ? 'Creating account…' : 'Create account')
          : (pending ? 'Signing in…' : 'Sign in')}
      </Button>
    </form>
  );
}
