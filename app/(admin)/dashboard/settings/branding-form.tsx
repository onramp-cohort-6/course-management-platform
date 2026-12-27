'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { toast } from '~/components/ui/toaster';
import { logoFileError, logoMimeTypes } from '~/modules/tenants/academy-logo';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTRPC } from '~/trpc/react';
import type { AcademyBranding } from '~/modules/academy-settings/academy-settings.dto';

export function BrandingForm({ tenant }: { tenant: AcademyBranding }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const [color, setColor] = useState(tenant.primaryColor ?? '');
  const [name, setName] = useState(tenant.name);
  const logo = preview || (!remove && tenant.logoUrl);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const trpc = useTRPC();
  const router = useRouter();
  const { mutate, isPending: pending } = useMutation(trpc.academySettings.update.mutationOptions({
    onError: issue => {
      const fields = issue.data?.zodError?.fieldErrors;
      toast.error(fields?.name?.[0] ?? fields?.primaryColor?.[0] ?? fields?.logo?.[0] ?? issue.message);
    },
  }));

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || error) return;
    const data = new FormData(event.currentTarget);
    data.set('tenantId', tenant.id);
    if (!preview) data.delete('logo');
    mutate(data, {
      onSuccess: branding => {
        if (input.current) input.current.value = '';
        setName(branding.name);
        setPreview('');
        setRemove(false);
        toast.success('Academy settings saved.');
        router.refresh();
      },
    });
  }

  return (
    <form onSubmit={submit} className="panel w-full !p-6">
      <h2>Academy branding</h2>
      <fieldset disabled={pending} className="mt-6 grid gap-6">
        <label className="field-label">
          Academy name
          <input className="field" name="name" required maxLength={100} value={name}
            onChange={event => setName(event.target.value)} />
        </label>
        <div>
          <label className="field-label" htmlFor="academy-logo">Academy logo</label>
          <div className="mt-2 flex items-center gap-4">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-border"
              style={{ color }}>
              {logo ? <Image unoptimized src={logo} alt="Academy logo preview" width={72} height={72}
                className="h-16 w-16 object-contain" /> : <Icon name="academy" size={36} />}
            </div>
            <div className="min-w-0">
              <input ref={input} id="academy-logo" name="logo" type="file" accept={logoMimeTypes.join(',')}
                className="field file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1"
                onChange={event => {
                  const file = event.target.files?.[0];
                  const issue = file ? logoFileError(file) : '';
                  setError(issue || '');
                  if (issue) event.target.value = '';
                  setPreview(file && !issue ? URL.createObjectURL(file) : '');
                  setRemove(false);
                }} />
              <p className="muted mt-1 text-sm">PNG, JPEG or WebP up to 2 MB</p>
              {error && <p className="field-error" role="alert">{error}</p>}
              {logo && <button type="button" className="mt-2 text-sm font-medium text-red-700"
                onClick={() => {
                  if (input.current) input.current.value = '';
                  setPreview('');
                  setError('');
                  setRemove(true);
                }}>Remove logo</button>}
            </div>
          </div>
          {remove && <input type="hidden" name="removeLogo" value="yes" />}
        </div>
        <label className="field-label">
          Primary color
          <span className="flex items-center gap-3">
            <input type="color" value={color || '#5432bd'} className="h-10 w-14 cursor-pointer"
              onChange={event => setColor(event.target.value)} />
            <input type="hidden" name="primaryColor" value={color} />
            <span className="font-mono uppercase">{color || '#5432bd'}</span>
          </span>
        </label>
        <Button className="justify-self-start" type="submit" disabled={Boolean(error)}>
          {pending ? 'Saving…' : 'Save changes'}
        </Button>
      </fieldset>
    </form>
  );
}
