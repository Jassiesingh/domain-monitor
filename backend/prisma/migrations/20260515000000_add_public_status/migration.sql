-- AlterTable Monitor
ALTER TABLE "Monitor" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable User
ALTER TABLE "User" ADD COLUMN "statusPageEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "publicStatusId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_publicStatusId_key" ON "User"("publicStatusId");
