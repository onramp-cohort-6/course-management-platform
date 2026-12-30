import 'server-only';
import { S3Client } from '@aws-sdk/client-s3';

export class ObjectStorageError extends Error {}

let client: S3Client | undefined;

export function objectStorage() {
  const bucket = process.env.STORAGE_BUCKET?.trim();
  const region = process.env.STORAGE_REGION?.trim();
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY?.trim();
  if (!bucket || !region || Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new ObjectStorageError('Object storage is not configured.');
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
