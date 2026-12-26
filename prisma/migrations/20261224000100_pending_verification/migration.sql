ALTER TABLE "InviteCode"
ADD COLUMN "verificationHash" TEXT,
ADD COLUMN "verificationUntil" TIMESTAMP(3),
ADD COLUMN "verificationAttempts" INTEGER NOT NULL DEFAULT 0;
