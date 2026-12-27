import type { Metadata } from 'next';
import { DemoProvider } from '~/modules/academy/demo-provider';
import { Toaster } from '~/components/ui/toaster';
import './globals.css';

export const metadata: Metadata = {
  title: 'Atlas Academy | Course Workspace',
  description: 'A learning workspace for courses, materials, and discussion.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><DemoProvider>{children}</DemoProvider><Toaster /></body>
    </html>
  );
}
