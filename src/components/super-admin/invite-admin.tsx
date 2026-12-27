'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { toast } from '~/components/ui/toaster';
import { Button } from '~/components/ui/button';
import { academyUrl } from '~/modules/super-admin/routes';
import { useTRPC } from '~/trpc/react';
import { MissingAcademy } from './academy-details';
import { InvitationDelivery } from './invitation-delivery';

export function InviteAdmin({ slug }: { slug: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data: academy, isPending, isError } = useQuery(trpc.tenants.bySlug.queryOptions({ slug }));
  const invite = useMutation(trpc.tenants.inviteAdmin.mutationOptions({
    gcTime: 0,
    onSuccess({ delivery }) {
      if (delivery === 'accepted') toast.success('Admin invitation sent.');
      else toast.error('Invitation created, but email delivery could not be confirmed.');
      void queryClient.invalidateQueries({ queryKey: trpc.tenants.bySlug.queryKey({ slug }) });
      void queryClient.invalidateQueries({ queryKey: trpc.tenants.list.queryKey() });
    },
  }));
  if (isPending) return <p role="status" className="muted">Loading academy…</p>;
  if (isError) return <p role="alert">Could not load the academy.</p>;
  if (!academy) return <MissingAcademy />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invite.isPending) return;
    const email = String(new FormData(event.currentTarget).get('email'));
    invite.mutate({ slug, email });
  }

  return (
    <>
      <div className="page-heading"><div><h1>Invite Admin</h1><p>{academy.name}</p></div></div>
      {invite.data ? (
        <section className="panel form-stack" aria-label="Admin invitation">
          <p>{invite.data.recipientEmail}</p>
          <InvitationDelivery id={invite.data.id} slug={slug} delivery={invite.data.delivery} />
          <div className="form-actions"><Button asChild><Link href={academyUrl(slug)}>View academy</Link></Button></div>
        </section>
      ) : (
        <form className="panel form-stack w-full" onSubmit={submit}>
          <label className="field-label">Admin email<input className="field" name="email" type="email" required maxLength={254} /></label>
          {invite.isError && <p role="alert" className="text-sm text-red-700">{invite.error.data?.code === 'CONFLICT' ? invite.error.message : 'Could not create the invitation. Please try again.'}</p>}
          <div className="form-actions">
            <Button asChild variant="outline"><Link href={academyUrl(slug)}>Back to academy</Link></Button>
            <Button type="submit" disabled={invite.isPending}>{invite.isPending ? 'Creating…' : 'Create invitation'}</Button>
          </div>
        </form>
      )}
    </>
  );
}
