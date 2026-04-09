import { Prisma } from "@prisma/client";

import { getArticleByIdServer } from "@/lib/articles-server";
import { prisma } from "@/lib/prisma";
import { buildBestRecordKey } from "@/lib/persistence";
import type { ErrorHeatmapEntry, HistoryRecord, ParagraphStats, SessionCompletePayload, TypingMode } from "@/types";

function serializePreset(preset: SessionCompletePayload["preset"]) {
  return String(preset);
}

function deserializePreset(value: string): HistoryRecord["preset"] {
  if (value === "article" || value === "paragraph") {
    return value;
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) ? (numeric as HistoryRecord["preset"]) : "article";
}

function isParagraphStats(value: unknown): value is ParagraphStats[] {
  return Array.isArray(value);
}

function isErrorHeatmap(value: unknown): value is ErrorHeatmapEntry[] {
  return Array.isArray(value);
}

function toJsonValue<T>(value: T): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function mapTypingRecordToHistoryRecord(record: {
  id: string;
  articleId: string;
  articleTitle: string;
  articleDescription: string | null;
  articleAuthor: string | null;
  articleSource: string | null;
  mode: string;
  language: string;
  completed: boolean;
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  cpm: number;
  wpm: number;
  accuracy: number;
  progress: number;
  correctChars: number;
  typedChars: number;
  totalChars: number;
  mistakeCount: number;
  paragraphStats: unknown;
  errorHeatmap: unknown;
  brokeBest: boolean;
  preset: string;
}): HistoryRecord {
  return {
    id: record.id,
    articleId: record.articleId,
    articleTitle: record.articleTitle,
    articleDescription: record.articleDescription ?? undefined,
    articleAuthor: record.articleAuthor ?? undefined,
    articleSource: record.articleSource ?? undefined,
    mode: record.mode as HistoryRecord["mode"],
    language: record.language as HistoryRecord["language"],
    completed: record.completed,
    startedAt: record.startedAt.toISOString(),
    finishedAt: record.finishedAt.toISOString(),
    durationMs: record.durationMs,
    cpm: record.cpm,
    wpm: record.wpm,
    accuracy: record.accuracy,
    progress: record.progress,
    correctChars: record.correctChars,
    typedChars: record.typedChars,
    totalChars: record.totalChars,
    mistakeCount: record.mistakeCount,
    paragraphStats: isParagraphStats(record.paragraphStats) ? record.paragraphStats : [],
    errorHeatmap: isErrorHeatmap(record.errorHeatmap) ? record.errorHeatmap : [],
    brokeBest: record.brokeBest,
    preset: deserializePreset(record.preset)
  };
}

export async function createTypingRecordForUser(
  userId: string,
  articleId: string,
  mode: TypingMode,
  payload: SessionCompletePayload
) {
  const article = await getArticleByIdServer(articleId);

  if (!article) {
    throw new Error("Article not found");
  }

  const preset = serializePreset(payload.preset);
  const recordKey = buildBestRecordKey({
    articleId,
    mode,
    preset: payload.preset
  });

  const existingBest = await prisma.typingRecord.findMany({
    where: {
      userId,
      articleId,
      mode,
      preset
    },
    select: {
      cpm: true,
      articleId: true,
      mode: true,
      preset: true
    }
  });

  const currentBest = existingBest.reduce((best, record) => {
    const key = buildBestRecordKey({
      articleId: record.articleId,
      mode: record.mode as TypingMode,
      preset: deserializePreset(record.preset)
    });

    return key === recordKey ? Math.max(best, record.cpm) : best;
  }, 0);

  const created = await prisma.typingRecord.create({
    data: {
      userId,
      articleId: article.id,
      articleTitle: article.title,
      articleDescription: article.description,
      articleAuthor: article.author,
      articleSource: article.source,
      mode,
      language: article.language,
      preset,
      completed: payload.completed,
      durationMs: payload.metrics.elapsedMs,
      cpm: payload.metrics.cpm,
      wpm: payload.metrics.wpm,
      accuracy: payload.metrics.accuracy,
      progress: payload.metrics.progress,
      correctChars: payload.metrics.correctChars,
      typedChars: payload.metrics.typedChars,
      totalChars: [...payload.targetText].length,
      mistakeCount: payload.metrics.mistakeCount,
      brokeBest: payload.metrics.cpm > currentBest,
      paragraphStats: toJsonValue(payload.paragraphStats),
      errorHeatmap: toJsonValue(payload.errorHeatmap),
      startedAt: new Date(payload.startedAt),
      finishedAt: new Date(payload.finishedAt)
    }
  });

  return mapTypingRecordToHistoryRecord(created);
}

export async function getTypingRecordByIdForUser(userId: string, recordId: string) {
  try {
    const record = await prisma.typingRecord.findFirst({
      where: {
        id: recordId,
        userId
      }
    });

    return record ? mapTypingRecordToHistoryRecord(record) : null;
  } catch {
    return null;
  }
}

export async function listTypingRecordsForUser(userId: string) {
  try {
    const records = await prisma.typingRecord.findMany({
      where: { userId },
      orderBy: [{ finishedAt: "desc" }]
    });

    return records.map(mapTypingRecordToHistoryRecord);
  } catch {
    return [];
  }
}
