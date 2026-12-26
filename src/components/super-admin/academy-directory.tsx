'use client';

import { useQuery } from '@tanstack/react-query';
import { useTRPC } from '~/trpc/react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '~/components/academy/academy-ui';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { academyUrl, newAcademyPath } from '~/modules/super-admin/routes';

export function AcademyDirectory() {
  const trpc = useTRPC();
  const { data: academies = [], isPending, isError, refetch } = useQuery(trpc.tenants.list.queryOptions());
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const results = academies.filter(({ name, slug }) => name.toLowerCase().includes(query) || slug.includes(query));
  const onboarded = academies.filter(({ hasAdmin }) => hasAdmin).length;
  const stats = [
    { label: 'Total academies', value: academies.length, icon: 'layers', tone: 'lilac' },
    { label: 'With an onboarded Admin', value: onboarded, icon: 'checkCircle', tone: 'mint' },
    { label: 'Awaiting an Admin', value: academies.length - onboarded, icon: 'academy', tone: 'peach' },
  ] as const;

  return (
    <>
      <div className="page-heading">
        <div><h1>Academies</h1><p>Create academies and review their Admin onboarding.</p></div>
        <Button asChild><Link href={newAcademyPath}><Icon name="plus" size={16} />Create academy</Link></Button>
      </div>
      {!isPending && !isError && (
        <dl className="stats-grid" aria-label="Academy onboarding statistics">
          {stats.map(({ label, value, icon, tone }) => (
            <div key={label} className="stat-card">
              <span className={`icon-tile tone-${tone}`} aria-hidden="true"><Icon name={icon} /></span>
              <div><dt>{label}</dt><dd>{value}</dd></div>
            </div>
          ))}
        </dl>
      )}
      <div className="panel form-stack mt-5">
        <label className="field-label">Search academies
          <input className="field" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or slug" />
        </label>
        {isPending ? <p role="status" className="muted">Loading academies…</p> : isError ? (
          <div><p role="alert" className="mb-3">Could not load academies.</p><Button variant="outline" onClick={() => void refetch()}>Retry</Button></div>
        ) : academies.length === 0 ? <EmptyState icon="academy" title="No academies yet" /> : results.length === 0 ? <EmptyState icon="academy" title="No matching academies" /> : (
          <ul className="mt-3 divide-y">
            {results.map(({ name, slug, hasAdmin, inviteCodes }) => {
              const status = inviteCodes.some((invite) => invite.recoveryRequested) ? 'Review request' : hasAdmin
                ? 'Admin onboarded'
                : inviteCodes.some((invite) => invite.status === 'Pending')
                  ? 'Invite pending'
                  : 'Admin needed';
              return (
                <li key={slug}>
                  <Link href={academyUrl(slug)} className="flex items-center gap-3 rounded-md px-2 py-3 hover:bg-muted">
                    <span className="icon-tile tone-lilac"><Icon name="academy" /></span>
                    <span className="min-w-0 flex-1 break-words"><strong className="block">{name}</strong><small className="muted">{slug}</small></span>
                    <span className={'status-pill ' + (status === 'Admin onboarded' ? 'published' : 'draft')}>{status}</span>
                    <Icon name="chevron" size={16} />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
