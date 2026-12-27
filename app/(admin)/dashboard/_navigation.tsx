'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';

const links = [
  { label: 'Dashboard', segment: null },
  { label: 'Courses', segment: 'courses' },
  { label: 'Admins', segment: 'admins' },
  { label: 'Instructors', segment: 'instructors' },
  { label: 'Students', segment: 'students' },
  { label: 'Settings', segment: 'settings' },
];

export function DashboardNavigation() {
  const current = useSelectedLayoutSegment();
  return (
    <nav className="mt-5 flex flex-wrap gap-1 md:mt-9 md:grid" aria-label="Admin">
      {links.map(({ label, segment }) => (
        <Link key={label} href={segment ? '/dashboard/' + segment : '/dashboard'}
          className="workspace-nav-link" aria-current={segment === current ? 'page' : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
