import 'server-only';
import { prismaDb } from 'prisma/prismaDb';
import {
  uploadAcademyLogo, removeAcademyLogo, isAcademyLogoFile,
} from '~/server/storage/academy-logos';
import type { AcademyBranding, UpdateBrandingInput } from './academy-settings.dto';

export async function updateAcademyBranding(
  tenant: Pick<AcademyBranding, 'id' | 'logoUrl'>,
  userId: string,
  { name, primaryColor, logo, removeLogo }: UpdateBrandingInput,
) {
  let uploaded: Awaited<ReturnType<typeof uploadAcademyLogo>> | undefined;
  let branding: AcademyBranding;
  try {
    if (logo && (logo.name || logo.size)) uploaded = await uploadAcademyLogo(logo);
    const data = {
      name, primaryColor: primaryColor || null,
      logoUrl: uploaded?.url ?? (removeLogo ? null : tenant.logoUrl),
    };
    branding = { id: tenant.id, ...data };
    const { count } = await prismaDb.tenant.updateMany({
      where: {
        id: tenant.id, logoUrl: tenant.logoUrl,
        memberships: { some: { userId, role: 'ADMIN' } },
      },
      data,
    });
    if (!count) {
      if (uploaded) await removeAcademyLogo(uploaded.key);
      return null;
    }
  } catch (error) {
    if (uploaded) await removeAcademyLogo(uploaded.key);
    throw error;
  }

  const previous = tenant.logoUrl?.match(/^\/api\/academy-logos\/([^/]+)$/)?.[1];
  if ((uploaded || removeLogo) && previous && isAcademyLogoFile(previous)) {
    await removeAcademyLogo('academy-logos/' + previous);
  }
  return branding;
}
