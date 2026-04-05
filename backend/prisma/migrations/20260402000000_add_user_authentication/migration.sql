CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

ALTER TABLE "Monitor"
ADD COLUMN "userId" UUID;

INSERT INTO "User" ("id", "email", "password", "createdAt")
SELECT
    '00000000-0000-0000-0000-000000000001',
    'legacy-monitor-owner@example.local',
    'LEGACY_ACCOUNT_RESET_REQUIRED',
    CURRENT_TIMESTAMP
WHERE EXISTS (SELECT 1 FROM "Monitor")
  AND NOT EXISTS (
    SELECT 1
    FROM "User"
    WHERE "id" = '00000000-0000-0000-0000-000000000001'
  );

UPDATE "Monitor"
SET "userId" = '00000000-0000-0000-0000-000000000001'
WHERE "userId" IS NULL;

ALTER TABLE "Monitor"
ALTER COLUMN "userId" SET NOT NULL;

CREATE INDEX "Monitor_userId_createdAt_idx" ON "Monitor"("userId", "createdAt");

ALTER TABLE "Monitor" ADD CONSTRAINT "Monitor_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
