ALTER TABLE "Monitor"
ADD COLUMN "domainName" TEXT,
ADD COLUMN "alertBeforeDays" INTEGER,
ADD COLUMN "expirationDate" TIMESTAMP(3),
ADD COLUMN "daysRemaining" INTEGER;
