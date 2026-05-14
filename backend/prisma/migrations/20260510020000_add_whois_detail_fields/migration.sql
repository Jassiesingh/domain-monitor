-- AlterTable
ALTER TABLE "Monitor" ADD COLUMN "whoisRegistrar" TEXT;
ALTER TABLE "Monitor" ADD COLUMN "whoisCreatedDate" TIMESTAMP(3);
ALTER TABLE "Monitor" ADD COLUMN "whoisUpdatedDate" TIMESTAMP(3);
ALTER TABLE "Monitor" ADD COLUMN "whoisNameServers" JSONB;
ALTER TABLE "Monitor" ADD COLUMN "whoisRegistrant" TEXT;
