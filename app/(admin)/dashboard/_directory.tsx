import type { MemberRole } from '~/modules/invitations/invitations.dto';
import { getServerCaller } from '~/trpc/server';
import { MemberDirectory } from '~/components/academy/member-directory';
import { requireAdmin } from '~/server/auth/require-admin';

export async function AcademyDirectory({ role, title }: {
  role: MemberRole;
  title: string;
}) {
  const { tenant } = await requireAdmin();
  const { members, invitations } = await getServerCaller().dashboard.members({ tenantId: tenant.id, role });
  return (
    <MemberDirectory key={tenant.id + role} tenantId={tenant.id} role={role}
      title={title} members={members} invitations={invitations} />
  );
}
