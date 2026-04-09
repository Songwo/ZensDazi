import { Activity, Medal, Trophy } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { getLeaderboardSnapshot } from "@/lib/leaderboard";
import { formatDateTime, formatNumber } from "@/lib/utils";

export default async function LeaderboardPage() {
  const user = await getCurrentUser();
  const snapshot = await getLeaderboardSnapshot(user?.id, 100);

  return (
    <main className="min-h-[100dvh] pb-12">
      <SiteHeader user={user} />
      <div className="page-width grid gap-8 py-8">
        <section className="grid gap-8 border-b border-border/60 pb-8 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
          <div>
            <Badge className="mb-5">Leaderboard</Badge>
            <h1 className="max-w-5xl text-[clamp(2.6rem,4.8vw,5.2rem)] font-medium tracking-[-0.07em]">
              查看完整积分榜和活跃练习者表现。
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-textMuted md:text-lg">
              第一版排行榜基于已完成的练习记录做服务端聚合，展示积分、平均 CPM、最佳 CPM、连续练习天数、完成次数和最近活跃时间。
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/library" size="lg">开始练习</ButtonLink>
              <ButtonLink href="/" variant="secondary" size="lg">返回首页</ButtonLink>
            </div>
          </div>

          <Card className="p-6 md:p-7">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <Trophy size={14} />
              我的排名
            </div>
            {snapshot.currentUser ? (
              <div className="mt-5 space-y-4 text-sm leading-7 text-textMuted">
                <div className="text-4xl font-medium text-text">#{snapshot.currentUser.rank}</div>
                <div>{formatNumber(snapshot.currentUser.points)} 分</div>
                <div>平均 {snapshot.currentUser.averageCpm} CPM · 最佳 {snapshot.currentUser.bestCpm} CPM</div>
                <div>连续 {snapshot.currentUser.streak} 天 · 完成 {formatNumber(snapshot.currentUser.completedCount)} 次</div>
                <div>
                  最近活跃 {snapshot.currentUser.lastFinishedAt ? formatDateTime(snapshot.currentUser.lastFinishedAt) : "暂无"}
                </div>
              </div>
            ) : (
              <div className="mt-5 text-sm leading-7 text-textMuted">
                登录后完成练习，就会在这里看到你的实时排名和积分汇总。
              </div>
            )}
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            { label: "上榜人数", value: snapshot.leaderboard.length, detail: "当前榜单已展示的练习者", icon: Medal },
            {
              label: "榜首积分",
              value: snapshot.leaderboard[0]?.points ?? 0,
              detail: snapshot.leaderboard[0] ? `当前第一名：${snapshot.leaderboard[0].name}` : "还没有可展示的数据",
              icon: Trophy
            },
            {
              label: "最近活跃",
              value: snapshot.leaderboard.filter((item) => item.lastFinishedAt).length,
              detail: "最近完成过练习并计入榜单的用户数",
              icon: Activity
            }
          ].map((item) => (
            <Card key={item.label} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{item.label}</div>
                  <div className="mt-3 text-3xl font-medium">{formatNumber(item.value)}</div>
                  <div className="mt-2 text-sm leading-6 text-textMuted">{item.detail}</div>
                </div>
                <div className="rounded-2xl border border-border/70 bg-panelStrong p-2.5">
                  <item.icon size={18} />
                </div>
              </div>
            </Card>
          ))}
        </section>

        <Card className="p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <CardHeader className="p-0">
              <CardTitle>排行榜详情</CardTitle>
              <CardDescription>按积分排序；同分时依次比较最佳 CPM 和完成次数。</CardDescription>
            </CardHeader>
          </div>

          <div className="mt-6 grid gap-4">
            {snapshot.leaderboard.length ? (
              snapshot.leaderboard.map((item) => (
                <div key={item.userId} className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="text-xl font-semibold text-text">#{item.rank} {item.name}</div>
                        <Badge>{formatNumber(item.points)} 分</Badge>
                        <Badge>连续 {item.streak} 天</Badge>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-textMuted">
                        <span>平均 {item.averageCpm} CPM</span>
                        <span>最佳 {item.bestCpm} CPM</span>
                        <span>完成 {formatNumber(item.completedCount)} 次</span>
                        <span>最近活跃 {item.lastFinishedAt ? formatDateTime(item.lastFinishedAt) : "暂无"}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[24px] border border-dashed border-border bg-panelStrong px-5 py-6 text-sm leading-7 text-textMuted">
                还没有可展示的排行榜数据。完成一次练习后，这里就会开始出现积分和排名。
              </div>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
