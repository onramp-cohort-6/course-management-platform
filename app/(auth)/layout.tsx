import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '~/components/academy/icon';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-5 px-4 py-10">
      <Link href="/" className="brand-link rounded-md">
        <span className="brand-mark"><Icon name="academy" size={22} /></span>
        <strong>Course Workspace</strong>
      </Link>
      <section className="panel w-full max-w-md !p-6 sm:!p-8">{children}</section>
    </main>
  );
}
