import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';

/** Reads lesson PDFs from the storage configured in .env (the same settings the app uses). */
export function createPdfLoader() {
  const bucket = process.env.STORAGE_BUCKET?.trim();
  const region = process.env.STORAGE_REGION?.trim();
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY?.trim();
  let client;
  return async (key) => {
    if (!bucket || !region) throw new Error('Object storage is not configured, so this lesson\'s PDF cannot be read.');
    client ??= new S3Client({
      region,
      endpoint: process.env.STORAGE_ENDPOINT?.trim() || undefined,
      forcePathStyle: process.env.STORAGE_FORCE_PATH_STYLE === 'true',
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    });
    try {
      const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(30000) });
      return await object.Body.transformToByteArray();
    } catch (error) {
      throw new Error(`Could not download PDF ${key} (${error?.name ?? 'error'}). Is the storage (MinIO) running?`);
    }
  };
}
