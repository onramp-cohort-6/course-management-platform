import { isAcademyLogoFile, readAcademyLogo } from '~/server/storage/academy-logos';

export async function GET(_request: Request, { params }: RouteContext<'/api/academy-logos/[filename]'>) {
  const { filename } = await params;
  if (!isAcademyLogoFile(filename)) return new Response(null, { status: 404 });

  try {
    const { Body } = await readAcademyLogo(filename);
    if (!Body) return new Response(null, { status: 404 });

    return new Response(Body.transformToWebStream(), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (error instanceof Error && (error.name === 'NoSuchKey' || error.name === 'NotFound')) {
      return new Response(null, { status: 404 });
    }
    console.warn('Could not read an academy logo.');
    return new Response(null, { status: 503 });
  }
}
