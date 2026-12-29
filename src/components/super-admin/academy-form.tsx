'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { toast } from '~/components/ui/toaster';
import { Button } from '~/components/ui/button';
import { academiesPath, academyUrl } from '~/modules/super-admin/routes';
import { logoFileError, logoMimeTypes } from '~/modules/tenants/academy-logo';
import { createTenantInputSchema } from '~/modules/tenants/tenants.dto';
import { useTRPC } from '~/trpc/react';
import { InvitationDelivery } from './invitation-delivery';

export function AcademyForm() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [customSlug, setCustomSlug] = useState<string>();
  const suggestedSlug = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '');
  const [error, setError] = useState('');
  const [logoError, setLogoError] = useState('');
  const [preview, setPreview] = useState('');
  const logoInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  const create = useMutation(trpc.tenants.create.mutationOptions({
    gcTime: 0,
    onSuccess({ slug }) {
      toast.success('Academy created.');
      void queryClient.invalidateQueries({ queryKey: trpc.tenants.bySlug.queryKey({ slug }) });
      void queryClient.invalidateQueries({ queryKey: trpc.tenants.list.queryKey() });
    },
    onError(error) {
      const code = error.data?.code;
      setError(code === 'CONFLICT' || code === 'BAD_REQUEST' || code === 'SERVICE_UNAVAILABLE'
        ? error.message
        : 'Could not create the academy. Please try again.');
    },
  }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (create.isPending || logoError) return;
    const data = new FormData(event.currentTarget);
    const input = createTenantInputSchema.safeParse({ name: data.get('name'), slug: data.get('slug'), adminEmail: data.get('adminEmail'), primaryColor: data.get('primaryColor') });
    if (!input.success) {
      setError(input.error.issues[0].message);
      return;
    }
    setError('');
    create.mutate(preview ? data : input.data);
  }

  function chooseLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    const problem = file ? logoFileError(file) : null;
    setLogoError(problem ?? '');
    if (problem) event.currentTarget.value = '';
    setPreview(file && !problem ? URL.createObjectURL(file) : '');
  }

  function removeLogo() {
    if (logoInput.current) logoInput.current.value = '';
    setLogoError('');
    setPreview('');
  }

  if (create.data) {
    return (
      <>
        <div className="page-heading"><div><h1>{create.data.name}</h1><p>Academy created</p></div></div>
        <section className="panel form-stack" aria-label="Admin invitation">
          <p>{create.data.invitation.recipientEmail}</p>
          <InvitationDelivery id={create.data.invitation.id} slug={create.data.slug} delivery={create.data.invitation.delivery} />
          <div className="form-actions"><Button asChild><Link href={academyUrl(create.data.slug)}>View academy</Link></Button></div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="page-heading"><div><h1>Create academy</h1></div></div>
      <form className="panel form-stack lg:grid-cols-2" onSubmit={submit} onChange={() => setError('')} aria-busy={create.isPending}>
        <label className="field-label">Academy name<input className="field" name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} autoComplete="organization" /></label>
        <label className="field-label">Academy slug<input className="field" name="slug" value={customSlug ?? suggestedSlug} onChange={(event) => setCustomSlug(event.target.value)} required maxLength={60} placeholder="example-academy" /></label>
        <label className="field-label lg:col-span-2">First Admin email<input className="field" name="adminEmail" type="email" required maxLength={254} /></label>
        <label className="field-label self-start">
          Primary color (optional)
          <input className="field h-12" name="primaryColor" maxLength={7} placeholder="#563CC9" />
        </label>
        <div className="field-label min-w-0 content-start">
          <label htmlFor="academy-logo">Academy logo (optional)</label>
          <div className="flex min-w-0 items-start gap-3">
            {preview && <Image src={preview} alt="Academy logo preview" width={48} height={48} unoptimized className="h-12 w-12 shrink-0 rounded-md border border-border bg-background object-contain" />}
            <div className="grid min-w-0 flex-1 gap-2">
              <input id="academy-logo" className="field h-12 cursor-pointer truncate file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:font-semibold file:text-primary hover:file:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" ref={logoInput} name="logo" type="file" accept={logoMimeTypes.join(',')} onChange={chooseLogo} aria-describedby={logoError ? 'academy-logo-hint academy-logo-error' : 'academy-logo-hint'} aria-invalid={Boolean(logoError)} />
              <p id="academy-logo-hint" className="muted text-sm">PNG, JPEG, or WebP, up to 2 MB.</p>
              {logoError && <p id="academy-logo-error" role="alert" className="text-sm text-red-700">{logoError}</p>}
              {(preview || logoError) && <Button className="justify-self-start" type="button" size="sm" variant="outline" onClick={removeLogo}>{preview ? 'Remove logo' : 'Clear error'}</Button>}
            </div>
          </div>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 lg:col-span-2">{error}</p>}
        <div className="form-actions lg:col-span-2"><Button asChild variant="outline"><Link href={academiesPath}>Cancel</Link></Button><Button type="submit" disabled={create.isPending || Boolean(logoError)}>{create.isPending ? 'Creating…' : 'Create academy and invitation'}</Button></div>
      </form>
    </>
  );
}
