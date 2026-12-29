import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { objectStorage as logoStorage, ObjectStorageError as AcademyLogoStorageError } from './object-storage';
import sharp from 'sharp';
import { logoFileError } from '~/modules/tenants/academy-logo';

export class InvalidAcademyLogoError extends Error {}
export { AcademyLogoStorageError };

export function isAcademyLogoFile(file: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/.test(file);
}

async function normalizeLogo(file: File, cover: boolean) {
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
      .resize(cover ? 960 : 512, cover ? 640 : 512, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer();
  } catch {
    throw new InvalidAcademyLogoError('The logo could not be read. Try a different image.');
  }
}

export function uploadAcademyLogo(file: File) {
  return uploadImage(file, 'academy-logos');
}

export async function uploadImage(file: File, folder: 'academy-logos' | 'course-covers') {
  const body = await normalizeLogo(file, folder === 'course-covers');
  const { client, bucket } = logoStorage();
  const filename = `${randomUUID()}.webp`;
  const key = `${folder}/${filename}`;

  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: key, Body: body, ContentType: 'image/webp',
    }), { abortSignal: AbortSignal.timeout(10_000) });
  } catch (error) {
    await removeAcademyLogo(key);
    throw new AcademyLogoStorageError('Could not store the logo. Check the storage connection and try again.', { cause: error });
  }

  return { key, filename, url: `/api/${folder}/${filename}` };
}

export async function removeAcademyLogo(key: string) {
  try {
    const { client, bucket } = logoStorage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(5000) });
  } catch {
    console.warn('Could not clean up an unused academy logo.');
  }
}

export async function readImage(filename: string, folder: 'academy-logos' | 'course-covers' = 'academy-logos') {
  const { client, bucket } = logoStorage();
  return client.send(new GetObjectCommand({
    Bucket: bucket, Key: `${folder}/${filename}`,
  }), { abortSignal: AbortSignal.timeout(8000) });
}

export const readAcademyLogo = readImage;
export const removeImage = removeAcademyLogo;
