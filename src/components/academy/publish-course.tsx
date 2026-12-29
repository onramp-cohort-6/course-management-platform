'use client';

import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { useMutation } from '@tanstack/react-query';
import { useCourseFeedback } from '~/components/academy/use-course-feedback';
import { useTRPC } from '~/trpc/react';

export function PublishCourse({ tenantId, courseId, ready }: { tenantId: string; courseId: string; ready: boolean }) {
  const trpc = useTRPC();
  const feedback = useCourseFeedback('Could not publish the course. Try again.');
  const { mutate, isPending: pending } = useMutation(trpc.courses.publish.mutationOptions(feedback));
  return (
    <div className="grid gap-2">
      <Button disabled={!ready || pending} onClick={() => mutate({ tenantId, courseId }, {
        onSuccess: () => toast.success('Course published.'),
      })}>{pending ? 'Publishing…' : 'Publish course'}</Button>
      {!ready && <p className="muted text-sm">Publish at least one lesson first.</p>}
    </div>
  );
}
