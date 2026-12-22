import { InviteAdmin } from '~/components/super-admin/invite-admin';

export default async function Page({ params }: PageProps<'/academies/[slug]/invite'>) {
  const { slug } = await params;
  return <InviteAdmin slug={slug} />;
}
