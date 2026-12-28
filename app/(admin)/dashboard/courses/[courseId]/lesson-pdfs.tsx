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
    <div className="grid min-w-0 items-center gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-[1fr_auto] text-sm">
      <div className="grid gap-1">
        <strong className="flex items-center gap-2"><Icon name="file" size={17} />Lesson attachments</strong>
        {editable && <span className="muted text-xs">PDF only · Up to 5 MB each</span>}
      </div>
      {materials.map(file => (
        <div key={file.id} className="col-span-full flex items-center gap-3 rounded-lg border border-border bg-white px-3 py-2">
          <span className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">PDF</span>
          <a className="flex-1 break-all font-medium text-primary hover:underline"
            href={'/api/lesson-pdfs/' + file.id} download>{file.title}</a>
          {editable && <button type="button" disabled={busy} className="rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
            aria-label={'Remove ' + file.title} onClick={() => {
              if (window.confirm('Remove ' + file.title + ' from this lesson?')) {
                remove.mutate({ tenantId, courseId, lessonId, materialId: file.id });
              }
            }}>Remove</button>}
        </div>
      ))}
      {editable && <div className="sm:col-start-2 sm:row-start-1">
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
        <Button type="button" variant="outline" size="sm" className="w-full text-primary" disabled={busy} onClick={() => picker.current?.click()}>
          <Icon name="upload" size={16} />{upload.isPending ? 'Uploading…' : 'Attach PDF'}
        </Button>
      </div>}
    </div>
  );
}
