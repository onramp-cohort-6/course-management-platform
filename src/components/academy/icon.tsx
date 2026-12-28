import type { ReactNode } from 'react';

const paths = {
  grid: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>,
  shield: <path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6ZM8 12l3 3 5-6"/>,
  teacher: <><circle cx="7" cy="9" r="3"/><path d="M2 20v-2a5 5 0 0 1 10 0v2M12 4h10v12h-7M14 8h4m-4 4h2"/></>,
  academy: <><path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 3 9 3 12 0v-5m4-2v6"/></>,
  alertCircle: <><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01" strokeWidth="2"/></>,
  arrow: <><path d="M5 12h14m-6-6 6 6-6 6"/></>,
  back: <path d="M19 12H5m6-6-6 6 6 6"/>,
  book: <><path d="M12 5c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Z"/><path d="M12 5v14"/></>,
  bookOpen: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m3-12h5m-5 4h3"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  checkCircle: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  chevron: <path d="m9 18 6-6-6-6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  code: <path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  design: <><path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.2-3.1 1.8 1.8 0 0 1 1.2-3.1H18a3 3 0 0 0 3-3c0-5-4-8.8-9-8.8Z"/><path d="M7.5 11h.01M10 7.5h.01M14 7.5h.01m3 3.5h.01" strokeWidth="2.6"/></>,
  eye: <><path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/></>,
  eyeOff: <><path d="M3 3l18 18M6 7q-2 2-4 5 6 10 15 6M10 5q7-1 12 7l-3 4M10 10a3 3 0 0 0 4 4"/></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h5"/></>,
  git: <><circle cx="6" cy="5" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="19" r="2"/><path d="M6 7v10m12-9a7 7 0 0 1-7 7H6"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/></>,
  message: <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.8-.8L3 21l1.8-5.7a9 9 0 0 1-.8-3.8A8.5 8.5 0 0 1 12.5 3h.5a8.5 8.5 0 0 1 8 8v.5Z"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  sliders: <><path d="M4 7h5m4 0h7M4 17h9m4 0h3M9 4v6m8 4v6"/></>,
  sparkles: <><path d="m12 3 1.8 5.8L20 11l-6.2 2.2L12 19l-1.8-5.8L4 11l6.2-2.2L12 3ZM5 3v4M3 5h4m13 11v5m-2.5-2.5h5"/></>,
  trophy: <><path d="M7 4h10v6a5 5 0 0 1-10 0V4Zm0 1H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v5m-4 0h8"/></>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/></>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className}>
      {paths[name]}
    </svg>
  );
}
