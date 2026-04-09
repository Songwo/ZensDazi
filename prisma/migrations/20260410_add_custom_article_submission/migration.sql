-- CreateEnum
CREATE TYPE "CustomArticleSubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "CustomArticleSubmission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "status" "CustomArticleSubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomArticleSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomArticleSubmission_userId_status_idx" ON "CustomArticleSubmission"("userId", "status");

-- CreateIndex
CREATE INDEX "CustomArticleSubmission_status_createdAt_idx" ON "CustomArticleSubmission"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CustomArticleSubmission_reviewedById_idx" ON "CustomArticleSubmission"("reviewedById");

-- AddForeignKey
ALTER TABLE "CustomArticleSubmission" ADD CONSTRAINT "CustomArticleSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomArticleSubmission" ADD CONSTRAINT "CustomArticleSubmission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
