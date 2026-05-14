ALTER TABLE "MonitorLog"
ADD COLUMN "finalUrl" TEXT,
ADD COLUMN "redirectCount" INTEGER,
ADD COLUMN "redirectChain" JSONB,
ADD COLUMN "responseSize" INTEGER,
ADD COLUMN "sslValid" BOOLEAN,
ADD COLUMN "sslError" TEXT;
