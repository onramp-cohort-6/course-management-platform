BEGIN;

UPDATE "InviteCode" AS invite
SET "recipientUserId" = recipient."id"
FROM "User" AS recipient
WHERE invite."recipientUserId" IS NULL
  AND invite."recipientEmail" = recipient."email";

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "InviteCode"
        WHERE "recipientUserId" IS NULL
          AND "recipientEmail" IS NOT NULL
          AND "usedAt" IS NULL
          AND "expiresAt" > CURRENT_TIMESTAMP
    ) THEN
        RAISE EXCEPTION 'Resolve active email-bound invitations without an account before removing recipientEmail.';
    END IF;
END;
$$;

ALTER TABLE "InviteCode"
    DROP COLUMN "recipientEmail",
    DROP COLUMN "passwordSetupRequired";

COMMIT;
