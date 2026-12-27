'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from '~/components/ui/toaster';
import { Button } from '~/components/ui/button';
import type { InvitationDelivery as DeliveryStatus } from '~/modules/tenants/tenants.dto';
import { useTRPC } from '~/trpc/react';

const statusMessages: Record<DeliveryStatus, string> = {
  accepted: 'Invitation sent',
  not_configured: 'Email sender is not configured.',
  sender_forbidden: 'Brevo rejected the send. Check your API key, sender verification, and transactional email settings.',
  failed: 'Invitation email not confirmed.',
};

export function InvitationDelivery({ id, slug, delivery, canRetry = true }: {
  id: string;
  slug: string;
  delivery: DeliveryStatus;
  canRetry?: boolean;
}) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const resend = useMutation(trpc.tenants.resendAdminInvitation.mutationOptions({
    onError(error) {
      toast.error(error.message);
    },
    onSuccess(result) {
      if (result === 'accepted') toast.success('Invitation resent.');
      else toast.error(statusMessages[result]);
      void queryClient.invalidateQueries({ queryKey: trpc.tenants.bySlug.queryKey({ slug }) });
    },
  }));
  const status = resend.data ?? delivery;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="muted text-sm" role="status">
        {statusMessages[status]}
      </p>
      {canRetry && status !== 'accepted' && (
        <Button type="button" variant="outline" size="sm" disabled={resend.isPending} onClick={() => resend.mutate({ slug, id })}>
          {resend.isPending ? 'Sending…' : 'Resend invitation'}
        </Button>
      )}
    </div>
  );
}
