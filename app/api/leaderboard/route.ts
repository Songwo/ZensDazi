import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { getLeaderboardSnapshot } from "@/lib/leaderboard";

export async function GET() {
  const user = await getCurrentUser();
  const snapshot = await getLeaderboardSnapshot(user?.id);

  return NextResponse.json(snapshot);
}
