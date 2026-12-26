BEGIN;

ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "InviteCode"
    ADD COLUMN "recipientUserId" TEXT,
    ADD COLUMN "passwordSetupRequired" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "emailSentAt" TIMESTAMP(3),
    ADD CONSTRAINT "InviteCode_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
