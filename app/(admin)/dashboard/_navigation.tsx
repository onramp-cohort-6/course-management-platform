'use client';

import { Icon } from '~/components/academy/icon';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';

const links = [
  { label: 'Dashboard', icon: 'grid', segment: null },
  { label: 'Courses', icon: 'book', segment: 'courses' },
  { label: 'Admins', icon: 'shield', segment: 'admins' },
  { label: 'Instructors', icon: 'teacher', segment: 'instructors' },
  { label: 'Students', icon: 'academy', segment: 'students' },
  { label: 'Settings', icon: 'sliders', segment: 'settings' },
] as const;

export function DashboardNavigation() {
  const current = useSelectedLayoutSegment();
  return (
    <nav className="mt-5 flex flex-wrap gap-1 md:mb-4 md:overflow-y-auto md:mt-9 md:grid" aria-label="Admin">
      {links.map(({ label, segment, icon }) => (
        <Link key={label} href={segment ? '/dashboard/' + segment : '/dashboard'}
          className="workspace-nav-link" aria-current={segment === current ? 'page' : undefined}>
          <Icon name={icon} size={19} />{label}
        </Link>
      ))}
    </nav>
  );
}
