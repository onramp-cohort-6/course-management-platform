'use client';

import type { TRPCClientErrorLike } from '@trpc/client';
import { useRouter } from 'next/navigation';
import type { AppRouter } from '~/server/api/root';
import { toast } from '~/components/ui/toaster';

export function useCourseFeedback(fallback: string) {
  const router = useRouter();
  return {
    onSettled: () => router.refresh(),
    onError(error: TRPCClientErrorLike<AppRouter>) {
      const fields = error.data?.zodError?.fieldErrors;
      const message = fields && Object.values(fields).flat().find(Boolean);
      const showMessage = error.data?.code === 'CONFLICT' || error.data?.code === 'BAD_REQUEST';
      toast.error(message ?? (showMessage ? error.message : fallback));
    },
  };
}
