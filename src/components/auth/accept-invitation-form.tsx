'use client';

import { useActionState } from 'react';
import { Button } from '~/components/ui/button';
import { acceptInvitation, switchInvitationAccount } from '~/server/auth/actions';

export function AcceptInvitationForm({ code }: { code?: string }) {
  const [state, submit, pending] = useActionState(acceptInvitation, null);

  return (
    <>
      <form action={submit} className="form-stack" aria-busy={pending}>
        {code ? <input name="inviteCode" type="hidden" value={code} /> : (
          <label className="field-label">
            Invite code
            <input className="field" name="inviteCode" autoComplete="off" autoCapitalize="off" spellCheck={false} required />
          </label>
        )}
        {state?.error && <p className="field-error" role="alert">{state.error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Accepting…' : 'Accept invitation'}</Button>
      </form>
      <form action={switchInvitationAccount} className="mt-4">
        {code && <input type="hidden" name="inviteCode" value={code} />}
        <Button type="submit" variant="outline">Use another account</Button>
      </form>
    </>
  );
}
