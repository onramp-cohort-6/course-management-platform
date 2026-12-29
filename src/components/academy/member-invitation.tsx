'use client';

import { toast } from '~/components/ui/toaster';
import { Button } from '~/components/ui/button';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';

export function MemberInvitation({ tenantId, role, onSent }: { tenantId: string; onSent: () => void; role: 'ADMIN' | 'INSTRUCTOR' | 'STUDENT' }) {
  const label = role === 'ADMIN' ? 'Admin' : role === 'INSTRUCTOR' ? 'Instructor' : 'Student';
  const trpc = useTRPC();
  const router = useRouter();
  const { mutate, isPending: pending } = useMutation(trpc.invitations.send.mutationOptions({
    onSuccess: result => {
      onSent();
      toast.success(result.success);
    },
    onError: error => toast.error(error.data?.code === 'BAD_REQUEST' ? 'Enter a valid email address.' : error.message),
    onSettled: () => router.refresh(),
  }));

  return (
    <form onSubmit={event => {
      event.preventDefault();
      const email = String(new FormData(event.currentTarget).get('email') ?? '');
      mutate({ tenantId, role, email });
    }} className="mt-5 grid gap-4">
      <label className="field-label">
        {label} email
        <input className="field" name="email" type="email" required maxLength={254} />
      </label>
      <Button type="submit" disabled={pending}>{pending ? 'Sending…' : `Invite ${label}`}</Button>
    </form>
  );
}
