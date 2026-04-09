import { HomePage } from "@/components/home/home-page";
import { SiteHeader } from "@/components/site-header";
import { getAllArticlesServer } from "@/lib/articles-server";
import { getCurrentUser } from "@/lib/auth";
import { getLeaderboardSnapshot } from "@/lib/leaderboard";
import { getUserHomeSnapshot } from "@/lib/user-progress";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const [articles, leaderboardSnapshot, snapshot] = await Promise.all([
    getAllArticlesServer(),
    getLeaderboardSnapshot(user?.id),
    user ? getUserHomeSnapshot(user.id) : Promise.resolve(null)
  ]);

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={user} />
      <HomePage
        articles={articles}
        leaderboard={leaderboardSnapshot.leaderboard}
        currentUserLeaderboard={leaderboardSnapshot.currentUser}
        snapshot={snapshot}
        isAuthenticated={Boolean(user?.id)}
      />
    </main>
  );
}
