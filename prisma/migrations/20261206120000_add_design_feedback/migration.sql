-- CreateEnum
CREATE TYPE "DesignChoice" AS ENUM ('NEW', 'OLD', 'NO_PREFERENCE');

-- CreateTable
CREATE TABLE "DesignFeedback" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "role" "Role",
    "choice" "DesignChoice" NOT NULL,
    "rating" INTEGER,
    "reasons" TEXT[],
    "comment" TEXT,
    "device" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DesignFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DesignFeedback_createdAt_idx" ON "DesignFeedback"("createdAt");
