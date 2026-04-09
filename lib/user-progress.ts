import { prisma } from "@/lib/prisma";
import type { HistoryRecord } from "@/types";

import { listTypingRecordsForUser } from "@/lib/typing-records";

export async function getUserPreference(userId: string) {
  return prisma.userPreference.findUnique({
    where: { userId }
  });
}

export async function ensureDailyGoalPreference(userId: string, dailyGoalMinutes: number) {
  return prisma.userPreference.upsert({
    where: { userId },
    update: { dailyGoalMinutes },
    create: {
      userId,
      dailyGoalMinutes
    }
  });
}

export async function updateDailyGoalPreference(userId: string, dailyGoalMinutes: number) {
  return ensureDailyGoalPreference(userId, dailyGoalMinutes);
}

export async function touchUserArticleView(userId: string, articleId: string) {
  return prisma.userArticleState.upsert({
    where: {
      userId_articleId: {
        userId,
        articleId
      }
    },
    update: {
      lastViewedAt: new Date()
    },
    create: {
      userId,
      articleId,
      lastViewedAt: new Date()
    }
  });
}

export async function toggleFavoriteArticle(userId: string, articleId: string) {
  const existing = await prisma.userArticleState.findUnique({
    where: {
      userId_articleId: {
        userId,
        articleId
      }
    }
  });

  const nextValue = !(existing?.isFavorite ?? false);

  await prisma.userArticleState.upsert({
    where: {
      userId_articleId: {
        userId,
        articleId
      }
    },
    update: {
      isFavorite: nextValue
    },
    create: {
      userId,
      articleId,
      isFavorite: nextValue
    }
  });

  return nextValue;
}

export async function markArticlePracticed(userId: string, articleId: string) {
  return prisma.userArticleState.upsert({
    where: {
      userId_articleId: {
        userId,
        articleId
      }
    },
    update: {
      lastPracticedAt: new Date()
    },
    create: {
      userId,
      articleId,
      lastPracticedAt: new Date()
    }
  });
}

export async function getUserArticleStateMap(userId: string) {
  try {
    const states = await prisma.userArticleState.findMany({
      where: { userId }
    });

    return Object.fromEntries(
      states.map((state) => [
        state.articleId,
        {
          isFavorite: state.isFavorite,
          lastViewedAt: state.lastViewedAt?.toISOString() ?? null,
          lastPracticedAt: state.lastPracticedAt?.toISOString() ?? null
        }
      ])
    );
  } catch {
    return {};
  }
}

export async function getUserHomeSnapshot(userId: string) {
  try {
    const [records, preference, recentViews] = await Promise.all([
      listTypingRecordsForUser(userId),
      getUserPreference(userId),
      prisma.userArticleState.findMany({
        where: {
          userId,
          lastViewedAt: {
            not: null
          }
        },
        orderBy: [{ lastViewedAt: "desc" }],
        take: 4,
        select: {
          articleId: true
        }
      })
    ]);

    const today = new Date().toDateString();
    const todayDuration = records
      .filter((record) => new Date(record.finishedAt).toDateString() === today)
      .reduce((sum, record) => sum + record.durationMs, 0);

    return {
      dailyGoalMinutes: preference?.dailyGoalMinutes ?? 20,
      todayDuration,
      recentRecords: records.slice(0, 3),
      recentArticleIds: recentViews.map((item) => item.articleId)
    } satisfies {
      dailyGoalMinutes: number;
      todayDuration: number;
      recentRecords: HistoryRecord[];
      recentArticleIds: string[];
    };
  } catch {
    return {
      dailyGoalMinutes: 20,
      todayDuration: 0,
      recentRecords: [],
      recentArticleIds: []
    } satisfies {
      dailyGoalMinutes: number;
      todayDuration: number;
      recentRecords: HistoryRecord[];
      recentArticleIds: string[];
    };
  }
}
