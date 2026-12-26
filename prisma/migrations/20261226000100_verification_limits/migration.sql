CREATE TABLE "VerificationLimit" (
  "key" TEXT PRIMARY KEY,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL
);
CREATE INDEX "VerificationLimit_expiresAt_idx" ON "VerificationLimit" ("expiresAt");
