-- CreateTable
CREATE TABLE "TypingRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "articleTitle" TEXT NOT NULL,
    "articleDescription" TEXT,
    "articleAuthor" TEXT,
    "articleSource" TEXT,
    "mode" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "preset" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "cpm" INTEGER NOT NULL,
    "wpm" INTEGER NOT NULL,
    "accuracy" DOUBLE PRECISION NOT NULL,
    "progress" DOUBLE PRECISION NOT NULL,
    "correctChars" INTEGER NOT NULL,
    "typedChars" INTEGER NOT NULL,
    "totalChars" INTEGER NOT NULL,
    "mistakeCount" INTEGER NOT NULL,
    "brokeBest" BOOLEAN NOT NULL,
    "paragraphStats" JSONB NOT NULL,
    "errorHeatmap" JSONB NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TypingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TypingRecord_userId_finishedAt_idx" ON "TypingRecord"("userId", "finishedAt");

-- CreateIndex
CREATE INDEX "TypingRecord_userId_articleId_mode_preset_idx" ON "TypingRecord"("userId", "articleId", "mode", "preset");

-- CreateIndex
CREATE INDEX "TypingRecord_createdAt_idx" ON "TypingRecord"("createdAt");

-- AddForeignKey
ALTER TABLE "TypingRecord" ADD CONSTRAINT "TypingRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
