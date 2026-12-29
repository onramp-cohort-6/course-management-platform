'use client';

import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';
import { invitationEmailSchema } from '~/modules/invitations/invitations.dto';

type Result = { email: string; message: string; sent: boolean };

export function BulkInvitation({ tenantId, role }: {
  tenantId: string;
  role: 'INSTRUCTOR' | 'STUDENT';
}) {
  const [emails, setEmails] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate, isPending: pending } = useMutation(trpc.invitations.bulk.mutationOptions({
    onSuccess: rows => {
      setResults(rows);
      const sent = rows.filter(row => row.sent).length;
      const summary = sent + ' of ' + rows.length + ' invitations sent.';
      if (sent === rows.length) toast.success(summary);
      else toast.info(summary);
    },
    onError: () => toast.error('Check the directory for sent invitations before retrying.'),
    onSettled: () => router.refresh(),
  }));

  async function readFile(file?: File) {
    setEmails([]);
    setResults([]);
    setError('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 64 * 1024) {
      return setError('Choose a CSV file up to 64 KB.');
    }
    try {
      const lines = (await file.text()).split(/\r\n|\r|\n/).map(line => line.trim()).filter(Boolean);
      const values = lines.map(line => line.replace(/^"([^"]*)"$/, '$1').trim());
      if (values.shift()?.toLowerCase() !== 'email' || values.some(value => value.includes(','))) {
        return setError('Use one column headed email. Download the template for an example.');
      }
      if (!values.length || values.length > 50 || values.some(value => value.length > 254)) {
        return setError('Include 1 to 50 addresses, each up to 254 characters.');
      }
      setEmails(values);
    } catch {
      setError('Could not read this file. Try another CSV.');
    }
  }

  const seen = new Set<string>();
  const preview = emails.map(email => {
    const parsed = invitationEmailSchema.safeParse(email);
    if (!parsed.success) return 'Invalid email';
    if (seen.has(parsed.data)) return 'Duplicate in file';
    seen.add(parsed.data);
    return 'Ready';
  });

  function send() {
    mutate({ tenantId, role, emails });
  }

  return (
    <div className="mt-4 grid gap-4 text-sm">
      <p className="muted">Upload a CSV with one email per row, up to 50 addresses.</p>
      <a className="font-semibold text-primary hover:underline" download="invitations.csv"
        href="data:text/csv;charset=utf-8,email%0A">Download CSV template</a>
      <label className="field-label">CSV file
        <input type="file" className="field" accept=".csv" disabled={pending}
          onChange={event => void readFile(event.target.files?.[0])} />
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      {emails.length > 0 && (
        <>
          <h3 className="font-semibold">{results.length ? 'Import results' : 'Preview'}</h3>
          <ul className="max-h-56 divide-y divide-border overflow-auto">
            {emails.map((email, index) => (
              <li key={index} className="flex justify-between gap-3 py-2">
                <span className="break-all">{email}</span>
                <span className="shrink-0">{results[index]?.message ?? preview[index]}</span>
              </li>
            ))}
          </ul>
          {!results.length && (
            <Button disabled={pending || !seen.size} onClick={send}>
              {pending ? 'Sending…' : 'Send invitations'}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
