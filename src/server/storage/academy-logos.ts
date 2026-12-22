import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { logoFileError } from '~/modules/tenants/academy-logo';

export class InvalidAcademyLogoError extends Error {}
export class AcademyLogoStorageError extends Error {}

let client: S3Client | undefined;

function logoStorage() {
  const bucket = process.env.STORAGE_BUCKET?.trim();
  const region = process.env.STORAGE_REGION?.trim();
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !region || Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new AcademyLogoStorageError('Academy logo storage is not configured.');
  }

  client ??= new S3Client({
    region,
    endpoint: process.env.STORAGE_ENDPOINT?.trim() || undefined,
    forcePathStyle: process.env.STORAGE_FORCE_PATH_STYLE === 'true',
    credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { client, bucket };
}

export function isAcademyLogoFile(file: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/.test(file);
}

async function normalizeLogo(file: File) {
  const error = logoFileError(file);
  if (error) throw new InvalidAcademyLogoError(error);

  const bytes = Buffer.from(await file.arrayBuffer());
  const isPng = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const isWebp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!isPng && !isJpeg && !isWebp) throw new InvalidAcademyLogoError('Choose a valid PNG, JPEG, or WebP image.');

  try {
    return await sharp(bytes, { limitInputPixels: 16_000_000 })
      .autoOrient()
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer();
  } catch {
    throw new InvalidAcademyLogoError('The logo could not be read. Try a different image.');
  }
}

export async function uploadAcademyLogo(file: File) {
  const body = await normalizeLogo(file);
  const { client, bucket } = logoStorage();
  const filename = `${randomUUID()}.webp`;
  const key = `academy-logos/${filename}`;

  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: key, Body: body, ContentType: 'image/webp',
    }), { abortSignal: AbortSignal.timeout(10_000) });
  } catch (error) {
    await removeAcademyLogo(key);
    throw new AcademyLogoStorageError('Could not store the logo. Check the storage connection and try again.', { cause: error });
  }

  return { key, url: `/api/academy-logos/${filename}` };
}

export async function removeAcademyLogo(key: string) {
  try {
    const { client, bucket } = logoStorage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(5000) });
  } catch {
    console.warn('Could not clean up an unused academy logo.');
  }
}

export async function readAcademyLogo(filename: string) {
  const { client, bucket } = logoStorage();
  return client.send(new GetObjectCommand({
    Bucket: bucket, Key: `academy-logos/${filename}`,
  }), { abortSignal: AbortSignal.timeout(8000) });
}
