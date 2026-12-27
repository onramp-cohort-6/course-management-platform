'use client';

import { useState } from 'react';
import type { DirectoryInput, MemberDirectoryData } from '~/modules/dashboard/dashboard.dto';

type DirectoryProps = DirectoryInput & MemberDirectoryData & { title: string };

export function MemberDirectory({ title, members, invitations }: DirectoryProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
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
              <tr><th>Name</th><th>Email</th><th>Status</th><th>Joined or invited</th></tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.status + row.email} className="border-t border-border">
                  <td className="font-semibold">{row.fullName || '—'}</td>
                  <td>{row.email}</td>
                  <td><span className={row.status === 'Member' ? 'text-emerald-800' : 'text-amber-800'}>{row.status}</span></td>
                  <td className="whitespace-nowrap">{row.createdAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="muted p-8 text-center text-sm">
          {search || status !== 'All' ? 'No matches found.' : 'No ' + title.toLowerCase() + ' or invitations yet.'}
        </p>}
      </div>
    </>
  );
}
