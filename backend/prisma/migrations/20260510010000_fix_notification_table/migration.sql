-- Idempotent patch: the original add_user_notifications migration was recorded
-- as applied but its SQL never ran on the actual database. This migration
-- recreates the table and constraints safely, guarded against the shadow DB
-- which replayed the original migration correctly.

CREATE TABLE IF NOT EXISTS "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "monitorId" UUID,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");
CREATE INDEX IF NOT EXISTS "Notification_monitorId_createdAt_idx" ON "Notification"("monitorId", "createdAt");

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'Notification_userId_fkey' AND table_name = 'Notification'
  ) THEN
    ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'Notification_monitorId_fkey' AND table_name = 'Notification'
  ) THEN
    ALTER TABLE "Notification"
    ADD CONSTRAINT "Notification_monitorId_fkey"
    FOREIGN KEY ("monitorId") REFERENCES "Monitor"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
