import { getCurrentAccount } from '~/server/auth/accounts';
import { findDownload } from '~/modules/course-content/course-content.service';
import { readPdf } from '~/server/storage/lesson-pdfs';

export async function GET(_request: Request, { params }: { params: Promise<{ materialId: string }> }) {
  const account = await getCurrentAccount();
  if (!account || account.platformRole) return new Response(null, { status: 401 });
  const { materialId } = await params;
  const material = await findDownload(materialId, account.id);
  if (!material?.storageKey) return new Response(null, { status: 404 });
  try {
    const { Body } = await readPdf(material.storageKey);
    if (!Body) return new Response(null, { status: 404 });
    const name = encodeURIComponent(material.title).replaceAll("'", '%27');
    return new Response(Body.transformToWebStream(), { headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': "attachment; filename*=UTF-8''" + name,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return new Response('File temporarily unavailable.', { status: 503 });
  }
}
