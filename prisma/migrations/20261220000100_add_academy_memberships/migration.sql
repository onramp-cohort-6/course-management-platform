BEGIN;

CREATE TABLE "AcademyMembership" (
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "role" "InviteRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademyMembership_pkey" PRIMARY KEY ("userId", "tenantId"),
    CONSTRAINT "AcademyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AcademyMembership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "AcademyMembership_tenantId_role_idx" ON "AcademyMembership"("tenantId", "role");

INSERT INTO "AcademyMembership" ("userId", "tenantId", "role", "createdAt")
SELECT "id", "tenantId", "role"::text::"InviteRole", "createdAt"
FROM "User"
WHERE "tenantId" IS NOT NULL AND "role" <> 'SUPER_ADMIN';

COMMIT;
