import { TRPCReactProvider } from '~/trpc/react';
import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '~/components/academy/icon';
import { ProfileMenu } from '~/components/academy/profile-menu';
import { requireAdmin } from '~/server/auth/require-admin';
import { DashboardNavigation } from './_navigation';

function foreground(color: string) {
  const channels = [1, 3, 5].map(index => {
    const value = parseInt(color.slice(index, index + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance > 0.179 ? '0 0% 0%' : '0 0% 100%';
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { account, tenant } = await requireAdmin();
  const color = tenant.primaryColor;
  const branding = color && /^#[0-9a-f]{6}$/i.test(color) ? {
    '--primary': `from ${color} h s l`,
    '--ring': `from ${color} h s l`,
    '--soft-primary': `color-mix(in srgb, ${color} 12%, white)`,
    '--primary-foreground': foreground(color),
  } as CSSProperties : undefined;
  return (
    <div style={branding} className="admin-shell min-h-dvh md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="relative z-20 flex flex-col md:sticky md:top-0 md:h-dvh border-b border-border bg-white p-4 md:border-b-0 md:border-r md:py-7">
        <Link href="/dashboard" className="flex items-center gap-3 font-bold">
          {tenant.logoUrl ? (
            <Image src={tenant.logoUrl} alt="" width={40} height={40} unoptimized
              className="h-10 w-10 shrink-0 object-contain" />
          ) : <span className="brand-mark"><Icon name="academy" size={22} /></span>}
          <span className="break-all">{tenant.name}</span>
        </Link>
        <DashboardNavigation />
        <div className="mt-3 border-t border-border pt-3 md:mt-auto">
          <ProfileMenu name={account.fullName} email={account.email} />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="workspace-topbar">
          <span className="text-sm font-semibold">Academy Admin</span>
        </header>
        <main className="workspace-content"><TRPCReactProvider key={account.id + tenant.id}>{children}</TRPCReactProvider></main>
      </div>
    </div>
  );
}
