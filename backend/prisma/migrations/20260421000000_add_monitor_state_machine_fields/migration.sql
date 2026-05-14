ALTER TABLE "Monitor"
ADD COLUMN "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "consecutiveSuccesses" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastAlertType" TEXT;

ALTER TABLE "MonitorLog"
ADD COLUMN "previousStatus" TEXT,
ADD COLUMN "newStatus" TEXT,
ADD COLUMN "changedAt" TIMESTAMP(3);

UPDATE "Monitor"
SET "currentStatus" = CASE
  WHEN "currentStatus" IN ('UP', 'SAFE') THEN 'HEALTHY'
  WHEN "currentStatus" = 'CRITICAL' THEN 'DOWN'
  WHEN "currentStatus" = 'EXPIRED' THEN 'DOWN'
  ELSE "currentStatus"
END;

UPDATE "Monitor"
SET "lastAlertStatus" = CASE
  WHEN "lastAlertStatus" IN ('UP', 'SAFE', 'SSL_SAFE', 'DOMAIN_HEALTHY') THEN 'HEALTHY'
  WHEN "lastAlertStatus" IN ('DOWN', 'CRITICAL', 'EXPIRED') THEN 'DOWN'
  WHEN "lastAlertStatus" = 'WARNING' THEN 'WARNING'
  ELSE "lastAlertStatus"
END;

UPDATE "Monitor"
SET "lastAlertType" = CASE
  WHEN "lastAlertStatus" IN ('HEALTHY', 'WARNING', 'DOWN', 'RECOVERED') THEN "lastAlertStatus"
  ELSE NULL
END;

UPDATE "Monitor"
SET "consecutiveFailures" = CASE
  WHEN "currentStatus" IN ('PENDING', 'DOWN') THEN GREATEST("failureCount", 1)
  ELSE 0
END,
"consecutiveSuccesses" = CASE
  WHEN "currentStatus" IN ('HEALTHY', 'RECOVERED') THEN 1
  ELSE 0
END;

UPDATE "MonitorLog"
SET "status" = CASE
  WHEN "status" IN ('UP', 'SAFE') THEN 'HEALTHY'
  WHEN "status" IN ('CRITICAL', 'EXPIRED') THEN 'DOWN'
  ELSE "status"
END;

UPDATE "MonitorLog"
SET "previousStatus" = CASE WHEN "statusChanged" THEN 'UNKNOWN' ELSE NULL END,
    "newStatus" = CASE WHEN "statusChanged" THEN "status" ELSE NULL END,
    "changedAt" = CASE WHEN "statusChanged" THEN "createdAt" ELSE NULL END;
