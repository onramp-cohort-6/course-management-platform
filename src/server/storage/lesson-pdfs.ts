import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { objectStorage } from './object-storage';

export class InvalidPdf extends Error {}

export async function uploadPdf(file: File) {
  const bytes = Buffer.from(await file.arrayBuffer());
  if (!/^%PDF-\d\.\d/.test(bytes.subarray(0, 8).toString('latin1')) ||
      !bytes.subarray(-1024).includes('%%EOF')) {
    throw new InvalidPdf('Choose a valid PDF file.');
  }
  const { client, bucket } = objectStorage();
  const key = 'lesson-pdfs/' + randomUUID() + '.pdf';
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: key, Body: bytes, ContentType: 'application/pdf', ContentDisposition: 'attachment',
  }), { abortSignal: AbortSignal.timeout(30000) });
  return key;
}

export async function deletePdf(key: string) {
  if (!key.startsWith('lesson-pdfs/')) return;
  try {
    const { client, bucket } = objectStorage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(8000) });
  } catch {
    console.warn('Failed to clean up lesson attachment', key);
  }
}

export function readPdf(key: string) {
  const { client, bucket } = objectStorage();
  return client.send(new GetObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(30000) });
}
