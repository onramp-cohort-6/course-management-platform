'use client';

import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';
import { toast } from '~/components/ui/toaster';
import { Button } from '~/components/ui/button';
import { Icon } from './icon';
import { BulkInvitation } from './bulk-invitation';
import { MemberInvitation } from './member-invitation';

import type { DirectoryInput, MemberDirectoryData } from '~/modules/dashboard/dashboard.dto';

type DirectoryProps = DirectoryInput & MemberDirectoryData & { title: string };

export function MemberDirectory({ title, tenantId, role, members, invitations }: DirectoryProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<{ id: string; email: string }>();
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate: revoke, isPending: revoking } = useMutation(trpc.invitations.revoke.mutationOptions({
    onError: error => toast.error(error.message),
    onSettled: () => router.refresh(),
  }));
  const [open, setOpen] = useState<'single' | 'bulk'>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const { mutate: resend, isPending: sending } = useMutation(trpc.invitations.resend.mutationOptions({
    onSuccess: (_, { invitationId }) => {
      const invitation = invitations.find(item => item.id === invitationId);
      toast.success(`Invitation resent to ${invitation?.recipientUser?.email}.`);
    },
    onError: error => toast.error(error.message),
    onSettled: () => router.refresh(),
  }));
  const label = role === 'ADMIN' ? 'Admin' : role === 'INSTRUCTOR' ? 'Instructor' : 'Student';
  const query = search.trim().toLowerCase();
  const rows = [
    ...members.map(({ user, createdAt }) => ({ ...user, createdAt, invitationId: null, status: 'Member' })),
    ...invitations.map(({ id, recipientUser, createdAt, expired }) => ({
      fullName: '', email: recipientUser?.email ?? '', createdAt, invitationId: id,
      status: expired ? 'Expired' : 'Pending',
    })),
  ].filter(row => (status === 'All' || status === row.status) &&
    [row.fullName, row.email].some(value => value.toLowerCase().includes(query)));

  return (
    <>
      <div className="page-heading flex-wrap">
        <h1>{title}</h1>
        <div className="flex flex-wrap gap-2">
          {role !== 'ADMIN' && <Button className="page-action" variant="outline" onClick={() => {
            setOpen('bulk');
            dialog.current?.showModal();
          }}>
            <Icon name="upload" size={18} /> Bulk add
          </Button>}
          <Button className="page-action" onClick={() => {
            setOpen('single');
            dialog.current?.showModal();
          }}>
            <Icon name="plus" size={18} /> Add {label}
          </Button>
        </div>
      </div>
      <div className="panel !p-0">
        <div className="grid gap-3 p-5 sm:grid-cols-[1fr_190px]">
          <input className="field" type="search" aria-label="Search by name or email"
            placeholder="Search by name or email" value={search} onChange={event => setSearch(event.target.value)} />
          <select className="field" aria-label="Status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="All">All statuses</option>
            <option value="Member">Members</option>
            <option value="Pending">Pending invitations</option>
            <option value="Expired">Expired invitations</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm [&_td]:px-5 [&_td]:py-4 [&_th]:px-5 [&_th]:py-3">
            <thead className="bg-muted text-muted-foreground">
              <tr><th>Name</th><th>Email</th><th>Status</th><th>Joined or invited</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.status + row.email} className="border-t border-border">
                  <td className="font-semibold">{row.fullName || '—'}</td>
                  <td>{row.email}</td>
                  <td><span className={row.status === 'Member' ? 'text-emerald-800' : 'text-amber-800'}>{row.status}</span></td>
                  <td className="whitespace-nowrap">{row.createdAt.toISOString().slice(0, 10)}</td>
                  <td>
                    {row.invitationId && (
                      <div className="flex gap-2">
                        <form onSubmit={event => {
                          event.preventDefault();
                          if (row.invitationId) resend({ tenantId, role, invitationId: row.invitationId });
                        }}>
                          <Button type="submit" size="sm" variant="outline" disabled={sending}
                            aria-label={'Resend invitation to ' + row.email}>
                            {sending ? 'Sending…' : 'Resend invitation'}
                          </Button>
                        </form>
                        {row.status === 'Pending' && (
                          <Button type="button" size="sm" variant="outline" className="text-red-700"
                            disabled={sending || revoking} aria-label={'Revoke invitation to ' + row.email}
                            onClick={() => {
                              if (!row.invitationId) return;
                              setTarget({ id: row.invitationId, email: row.email });
                              confirmation.current?.showModal();
                            }}>
                            Revoke
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="muted p-8 text-center text-sm">
          {search || status !== 'All' ? 'No matches found.' : 'No ' + title.toLowerCase() + ' or invitations yet.'}
        </p>}
      </div>
      <dialog ref={confirmation} aria-labelledby="revoke-title" aria-describedby="revoke-description"
        onClose={() => setTarget(undefined)} onCancel={event => { if (revoking) event.preventDefault(); }}
        className="panel m-auto w-[calc(100%-2rem)] max-w-md !p-6 text-foreground backdrop:bg-black/40">
        <h2 id="revoke-title">Revoke invitation?</h2>
        <p id="revoke-description" className="muted mt-3 break-words text-sm">
          The {label.toLowerCase()} invitation link sent to <strong>{target?.email}</strong> will stop working.
          You can send a new invitation later.
        </p>
        <form onSubmit={event => {
          event.preventDefault();
          if (!target) return;
          revoke({ tenantId, invitationId: target.id }, {
            onSuccess: () => {
              confirmation.current?.close();
              toast.success(`Invitation to ${target.email} revoked.`);
            },
          });
        }} className="mt-6 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" disabled={revoking} onClick={() => confirmation.current?.close()}>
            Cancel
          </Button>
          <Button type="submit" disabled={revoking} className="bg-red-700 hover:bg-red-800">
            {revoking ? 'Revoking…' : 'Revoke invitation'}
          </Button>
        </form>
      </dialog>
      <dialog ref={dialog} aria-labelledby="invite-title" onClose={() => setOpen(undefined)}
        className="panel m-auto w-[calc(100%-2rem)] max-w-md !p-6 text-foreground backdrop:bg-black/40">
        <div className="section-heading">
          <h2 id="invite-title">{open === 'bulk' ? 'Bulk add ' + title : 'Add ' + label}</h2>
          <Button variant="ghost" onClick={() => dialog.current?.close()}>Close</Button>
        </div>
        {open === 'bulk' && role !== 'ADMIN' && <BulkInvitation tenantId={tenantId} role={role} />}
        {open === 'single' && <MemberInvitation tenantId={tenantId} role={role} onSent={() => dialog.current?.close()} />}
      </dialog>
    </>
  );
}
