import { AcademyDetails } from '~/components/super-admin/academy-details';

export default async function Page({ params }: PageProps<'/academies/[slug]'>) {
  const { slug } = await params;
  return <AcademyDetails slug={slug} />;
}
