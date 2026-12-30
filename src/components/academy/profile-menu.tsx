'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { logout } from '~/server/auth/actions';
import { Icon } from './icon';

export function ProfileMenu({ name, email }: { name: string; email: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();

  useEffect(() => {
    function closeOutside(event: Event) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);

  return (
    <details ref={menu} className="relative" onKeyDown={event => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector('summary')?.focus();
      }
    }}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-2 hover:bg-muted"
        aria-label="Profile menu">
        <span className="avatar">{initials}</span>
        <span className="min-w-0 flex-1 text-sm font-semibold">
          <span className="block truncate">{name}</span>
          <span className="block text-xs font-normal text-muted-foreground">Academy Admin</span>
        </span>
        <Icon name="down" className="rotate-180" size={16} />
      </summary>
      <div className="panel absolute left-0 bottom-full z-10 mb-2 w-64 max-w-[85vw] !p-2 text-sm shadow-lg">
        <div className="mb-1 border-b border-border px-3 py-2">
          <p className="break-words font-semibold">{name}</p>
          <p className="muted break-all text-xs">{email}</p>
        </div>
        <Link className="workspace-nav-link" href="/account">Your account</Link>
        <form action={logout}>
          <button className="workspace-nav-link w-full" type="submit">Sign out</button>
        </form>
      </div>
    </details>
  );
}
