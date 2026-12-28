'use client';

import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { Icon } from '~/components/academy/icon';

export function LessonPdfs({ tenantId, courseId, lessonId, materials, editable }: {
  tenantId: string;
  courseId: string;
  lessonId: string;
  materials: { id: string; title: string }[];
  editable: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const trpc = useTRPC();
  const router = useRouter();
  const upload = useMutation(trpc.courseContent.attachPdf.mutationOptions({
    onSuccess: () => { toast.success('PDF attached.'); router.refresh(); },
    onError: error => toast.error(error.data?.zodError?.fieldErrors.file?.[0] ?? error.message),
  }));
  const remove = useMutation(trpc.courseContent.removePdf.mutationOptions({
    onSuccess: () => { toast.success('PDF removed.'); router.refresh(); },
    onError: () => toast.error('Could not remove the attachment. Try again.'),
  }));
  const busy = upload.isPending || remove.isPending;
  if (!editable && !materials.length) return null;

  return (
    <div className="grid min-w-0 gap-2 border-t border-border pt-3 text-sm">
      <strong>Lesson attachments</strong>
      {materials.map(file => (
        <div key={file.id} className="flex items-center justify-between gap-3">
          <a className="break-all font-medium text-primary hover:underline"
            href={'/api/lesson-pdfs/' + file.id} download>{file.title}</a>
          {editable && <button type="button" disabled={busy} className="text-red-700"
            aria-label={'Remove ' + file.title} onClick={() => {
              if (window.confirm('Remove ' + file.title + ' from this lesson?')) {
                remove.mutate({ tenantId, courseId, lessonId, materialId: file.id });
              }
            }}>Remove</button>}
        </div>
      ))}
      {editable && <div className="flex flex-wrap items-center gap-3">
        <input type="file" hidden ref={picker} accept=".pdf,application/pdf" aria-label="Lesson PDF"
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file || busy) return;
            if (!/\.pdf$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024) {
              toast.error('Choose a PDF up to 5 MB.');
              return;
            }
            const data = new FormData();
            data.set('tenantId', tenantId);
            data.set('courseId', courseId);
            data.set('lessonId', lessonId);
            data.set('file', file);
            upload.mutate(data);
          }} />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => picker.current?.click()}>
          <Icon name="upload" size={16} />{upload.isPending ? 'Uploading…' : 'Attach PDF'}
        </Button>
        <span className="muted">Up to 5 MB per PDF</span>
      </div>}
    </div>
  );
}
