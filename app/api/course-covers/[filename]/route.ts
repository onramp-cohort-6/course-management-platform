import { prismaDb } from 'prisma/prismaDb';
import { requireAdmin } from '~/server/auth/require-admin';
import { isAcademyLogoFile, readImage } from '~/server/storage/academy-logos';

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { tenant } = await requireAdmin();
  const { filename } = await params;
  if (!isAcademyLogoFile(filename) || !await prismaDb.course.findFirst({
    where: { tenantId: tenant.id, coverFile: filename }, select: { id: true },
  })) return new Response(null, { status: 404 });
  try {
    const { Body } = await readImage(filename, 'course-covers');
    if (!Body) return new Response(null, { status: 404 });
    return new Response(Body.transformToWebStream(), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
