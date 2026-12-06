import { notFound } from 'next/navigation';
import { Workspace } from '~/components/academy/workspace';
import { isAcademyId, isMode } from '~/modules/academy/demo-data';

export default async function WorkspaceLayout({ children, params }: LayoutProps<'/[academy]/[mode]'>) {
  const { academy, mode } = await params;
  if (!isAcademyId(academy) || !isMode(mode)) notFound();
  return <Workspace academyId={academy} mode={mode}>{children}</Workspace>;
}
