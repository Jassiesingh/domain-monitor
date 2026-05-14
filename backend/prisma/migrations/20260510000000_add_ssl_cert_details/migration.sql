ALTER TABLE "Monitor"
ADD COLUMN "sslIssuer" TEXT,
ADD COLUMN "sslSubject" TEXT,
ADD COLUMN "sslValidFrom" TIMESTAMP(3),
ADD COLUMN "sslSans" JSONB,
ADD COLUMN "sslSerialNumber" TEXT,
ADD COLUMN "sslKeyBits" INTEGER,
ADD COLUMN "sslKeyType" TEXT;

ALTER TABLE "MonitorLog"
ADD COLUMN "sslDaysRemaining" INTEGER;
