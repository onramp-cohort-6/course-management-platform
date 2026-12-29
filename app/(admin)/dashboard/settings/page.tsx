import { requireAdmin } from '~/server/auth/require-admin';
import { BrandingForm } from './branding-form';

export default async function SettingsPage() {
  const { tenant } = await requireAdmin();
  return (
    <>
      <div className="page-heading"><h1>Settings</h1></div>
      <BrandingForm key={tenant.id} tenant={tenant} />
    </>
  );
}
