'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTRPC } from '~/trpc/react';
import Image from 'next/image';
import Link from 'next/link';
import { EmptyState } from '~/components/academy/academy-ui';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { academiesPath, academyUrl } from '~/modules/super-admin/routes';
import { InvitationDelivery } from './invitation-delivery';

export function MissingAcademy() {
  return (
    <EmptyState icon="academy" title="Academy unavailable">
      <p className="muted">Check the academy address or return to the directory.</p>
      <Button asChild variant="outline"><Link href={academiesPath}>Back to academies</Link></Button>
    </EmptyState>
  );
}

export function AcademyDetails({ slug }: { slug: string }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  function refreshInvitations() {
    void queryClient.invalidateQueries({ queryKey: trpc.tenants.bySlug.queryKey({ slug }) });
    void queryClient.invalidateQueries({ queryKey: trpc.tenants.list.queryKey() });
  }
  const approve = useMutation(trpc.tenants.inviteAdmin.mutationOptions({ onSuccess: refreshInvitations }));
  const decline = useMutation(trpc.tenants.declineAdminRecovery.mutationOptions({ onSuccess: refreshInvitations }));
  const deciding = approve.isPending || decline.isPending;
  const { data: academy, isPending, isError } = useQuery(trpc.tenants.bySlug.queryOptions({ slug }));
  if (isPending) return <p role="status" className="muted">Loading academy…</p>;
  if (isError) return <p role="alert">Could not load the academy.</p>;
  if (!academy) return <MissingAcademy />;
  const academyInvites = academy.inviteCodes;

  return (
    <>
      <div className="page-heading">
        <div className="flex min-w-0 items-center gap-4">
          {academy.logoUrl && <Image src={academy.logoUrl} alt="" width={64} height={64} unoptimized className="h-16 w-16 shrink-0 rounded-md border border-border object-contain" />}
          <div className="min-w-0 break-words">
            <h1>{academy.name}</h1>
            <p>Academy slug: {academy.slug}</p>
            {academy.primaryColor && <p>Primary color {academy.primaryColor}</p>}
          </div>
        </div>
        <Button asChild><Link href={academyUrl(slug) + '/invite'}><Icon name="plus" size={16} />Invite Admin</Link></Button>
      </div>
      <section className="panel form-stack" aria-labelledby="invitation-heading">
        <h2 id="invitation-heading">Admin invitations</h2>
        {decline.isError && <p role="alert" className="field-error">{decline.error.message}</p>}
        {approve.isError && <p role="alert" className="field-error">{approve.error.message}</p>}
        {academyInvites.length === 0 ? <p className="muted">No Admin invitations yet.</p> : (
          <ul className="divide-y">
            {academyInvites.map(({ id, createdAt, status, recipientEmail, emailSentAt, canRetry, recoveryRequested }) => (
              <li key={id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0 break-words">
                  {recipientEmail && <p>{recipientEmail}</p>}
                  <time className="muted text-sm" dateTime={createdAt.toISOString()}>Issued {createdAt.toLocaleString()}</time>
                  {(emailSentAt || canRetry) && (
                    <InvitationDelivery id={id} slug={slug} delivery={emailSentAt ? 'accepted' : 'failed'} canRetry={canRetry} />
                  )}
                </div>
                {recoveryRequested && recipientEmail ? (
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={deciding} onClick={() => approve.mutate({ slug, email: recipientEmail, requestId: id })}>
                      Approve and send new invitation
                    </Button>
                    <Button variant="outline" disabled={deciding} onClick={() => decline.mutate({ slug, id })}>
                      Decline
                    </Button>
                  </div>
                ) : <span className={'status-pill ' + (status === 'Accepted' ? 'published' : 'draft')}>
                  {status}
                </span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
