import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '~/components/academy/icon';
import { Button } from '~/components/ui/button';
import { academiesPath } from '~/modules/super-admin/routes';
import { logout } from '~/server/auth/actions';

export function SuperAdminWorkspace({ children }: { children: ReactNode }) {
  const brand = <><span className="brand-mark"><Icon name="academy" size={22} /></span><strong>Super Admin</strong></>;

  return (
    <div className="academy-shell">
      <a className="skip-link" href="#super-admin-content">Skip to content</a>
      <aside className="workspace-sidebar">
        <Link href={academiesPath} className="brand-link">{brand}</Link>
        <nav aria-label="Platform">
          <Link href={academiesPath} className="workspace-nav-link" aria-current="true"><Icon name="layers" size={19} />Academies</Link>
        </nav>
        <form action={logout} className="mt-auto border-t border-border pt-3">
          <Button type="submit" variant="ghost" className="w-full justify-start">Sign out</Button>
        </form>
      </aside>
      <div className="workspace-body">
        <header className="workspace-topbar">
          <Link href={academiesPath} className="brand-link mobile-brand">{brand}</Link>
          <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href={academiesPath}>Academies</Link></nav>
          <form action={logout} className="min-[791px]:hidden">
            <Button type="submit" variant="outline" size="sm">Sign out</Button>
          </form>
        </header>
        <main id="super-admin-content" className="workspace-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
