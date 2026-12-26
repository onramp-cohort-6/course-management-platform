CREATE TYPE "RecoveryDecision" AS ENUM ('APPROVED', 'DECLINED');
ALTER TABLE "InviteCode" ADD COLUMN "recoveryDecision" "RecoveryDecision";

UPDATE "InviteCode" SET "recoveryDecision" = 'APPROVED'
WHERE "recoveryRequestedAt" IS NOT NULL AND "revokedAt" IS NOT NULL;
