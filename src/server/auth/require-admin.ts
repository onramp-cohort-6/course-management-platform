import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { accountAcademies, getCurrentAccount } from '~/server/auth/accounts';

export const requireAdmin = cache(async () => {
  const account = await getCurrentAccount();
  if (!account) redirect('/login');
  if (account.platformRole === 'SUPER_ADMIN') redirect('/academies');
  const { active } = await accountAcademies(account.id);
  if (active?.role !== 'ADMIN') redirect('/account');
  return { account, tenant: active.tenant };
});
