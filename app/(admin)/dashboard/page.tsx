import { requireAdmin } from '~/server/auth/require-admin';

export default async function DashboardPage() {
  await requireAdmin();
  return <div className="page-heading"><h1>Dashboard</h1></div>;
}
