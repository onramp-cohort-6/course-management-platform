import { isIP } from 'node:net';
import { headers } from 'next/headers';
import type { Prisma } from '@prisma/client';
import { digestInviteCode } from './secrets';

export async function requesterKey() {
  // Only trust a header overwritten by the deployment's reverse proxy.
  const name = process.env.TRUSTED_CLIENT_IP_HEADER;
  const value = name ? (await headers()).get(name)?.trim() : undefined;
  const ip = value && isIP(value) ? new URL(isIP(value) === 6 ? 'http://[' + value + ']' : 'http://' + value).hostname : 'unknown';
  return digestInviteCode(ip);
}

export class VerificationLimitReached extends Error {}

export async function reserveVerification(tx: Prisma.TransactionClient, inviteId: string, requester: string, now: Date) {
  const expiresAt = new Date(now.getTime() + 10 * 60_000);
  await tx.$executeRaw`DELETE FROM "VerificationLimit" WHERE "expiresAt" <= ${now} AT TIME ZONE 'UTC'`;
  for (const [key, limit] of [['invite:' + inviteId, 5], ['ip:' + requester, 20]] as const) {
    const changed = await tx.$executeRaw`
      INSERT INTO "VerificationLimit" ("key", "expiresAt", "count") VALUES (${key}, ${expiresAt} AT TIME ZONE 'UTC', 1)
      ON CONFLICT ("key") DO UPDATE SET "count" = "VerificationLimit"."count" + 1
      WHERE "VerificationLimit"."count" < ${limit}
    `;
    if (!changed) throw new VerificationLimitReached();
  }
}
