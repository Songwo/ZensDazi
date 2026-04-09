import { LEADERBOARD_POINTS } from "@/lib/leaderboard-config";
import { prisma } from "@/lib/prisma";

function toDateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

function calculatePoints(record: {
  completed: boolean;
  cpm: number;
  accuracy: number;
  brokeBest: boolean;
}) {
  if (!record.completed) {
    return 0;
  }

  const completionPoints = LEADERBOARD_POINTS.completion;
  const speedPoints = Math.round(record.cpm / LEADERBOARD_POINTS.speedDivisor);
  const accuracyPoints = Math.max(
    0,
    Math.round((record.accuracy - LEADERBOARD_POINTS.accuracyBaseline) * LEADERBOARD_POINTS.accuracyMultiplier)
  );
  const bestBonus = record.brokeBest ? LEADERBOARD_POINTS.brokeBestBonus : 0;

  return completionPoints + speedPoints + accuracyPoints + bestBonus;
}

function calculateStreak(dates: string[]) {
  if (!dates.length) {
    return 0;
  }

  const uniqueDates = [...new Set(dates)].sort().reverse();
  let streak = 0;
  let cursor = new Date(`${uniqueDates[0]}T00:00:00.000Z`);

  for (const date of uniqueDates) {
    const current = new Date(`${date}T00:00:00.000Z`);
    if (current.getTime() !== cursor.getTime()) {
      break;
    }

    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return streak;
}

export async function getLeaderboardSnapshot(currentUserId?: string, limit = 10) {
  try {
    const users = await prisma.user.findMany({
      where: {
        typingRecords: {
          some: {}
        }
      },
      select: {
        id: true,
        name: true,
        email: true,
        typingRecords: {
          orderBy: [{ finishedAt: "desc" }],
          select: {
            completed: true,
            cpm: true,
            accuracy: true,
            brokeBest: true,
            finishedAt: true
          }
        }
      }
    })

    const rankedUsers = users
      .map((user) => {
        const completedRecords = user.typingRecords.filter((record) => record.completed);
        const totalPoints = completedRecords.reduce((sum, record) => sum + calculatePoints(record), 0);
        const averageCpm = completedRecords.length
          ? Math.round(completedRecords.reduce((sum, record) => sum + record.cpm, 0) / completedRecords.length)
          : 0;
        const bestCpm = completedRecords.reduce((best, record) => Math.max(best, record.cpm), 0);
        const streak = calculateStreak(completedRecords.map((record) => toDateKey(record.finishedAt)));
        const lastFinishedAt = completedRecords[0]?.finishedAt.toISOString() ?? null;

        return {
          userId: user.id,
          name: user.name ?? user.email?.split("@")[0] ?? "匿名用户",
          points: totalPoints,
          averageCpm,
          bestCpm,
          streak,
          completedCount: completedRecords.length,
          lastFinishedAt
        };
      })
      .filter((item) => item.completedCount > 0)
      .sort((left, right) => {
        if (right.points !== left.points) {
          return right.points - left.points;
        }

        if (right.bestCpm !== left.bestCpm) {
          return right.bestCpm - left.bestCpm;
        }

        return right.completedCount - left.completedCount;
      })
      .map((item, index) => ({
        rank: index + 1,
        ...item
      }));

    const leaderboard = rankedUsers.slice(0, limit);
    const currentUser = currentUserId ? rankedUsers.find((item) => item.userId === currentUserId) ?? null : null;

    return { leaderboard, currentUser };
  } catch {
    return {
      leaderboard: [],
      currentUser: null
    };
  }
}
