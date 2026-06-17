-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('SPEND_OVER', 'BALANCE_UNDER', 'INCOME_OVER');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('PUSH', 'EMAIL');

-- CreateTable
CREATE TABLE "alert_rules" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "thresholdCents" INTEGER NOT NULL,
    "channels" "AlertChannel"[],
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alert_rules_userId_enabled_idx" ON "alert_rules"("userId", "enabled");

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
