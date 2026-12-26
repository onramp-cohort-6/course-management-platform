ALTER TABLE "InviteCode"
ADD COLUMN "revokedAt" TIMESTAMP(3),
ADD COLUMN "recoveryRequestedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "InviteCode_open_recovery" ON "InviteCode" ("tenantId", "recipientUserId")
WHERE "recoveryRequestedAt" IS NOT NULL AND "revokedAt" IS NULL AND "usedAt" IS NULL;

CREATE TABLE "InvitationVerification" (
  "inviteId" TEXT NOT NULL REFERENCES "InviteCode"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "email" TEXT NOT NULL,
  "hash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("inviteId", "email")
);

ALTER TABLE "InviteCode" DROP COLUMN "verificationHash", DROP COLUMN "verificationUntil", DROP COLUMN "verificationAttempts";
