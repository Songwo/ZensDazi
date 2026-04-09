"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  Clock3,
  Flame,
  Sparkles,
  Target,
  Trophy,
  Waves
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatAccuracy, formatDuration, formatNumber } from "@/lib/utils";
import { useHistoryStore } from "@/store/history-store";
import { useLibraryStore } from "@/store/library-store";
import { useSettingsStore } from "@/store/settings-store";
import type { Article, HistoryRecord } from "@/types";

function RevealSection({
  children,
  className,
  delay = 0,
  reduceMotion
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  reduceMotion?: boolean;
}) {
  return (
    <motion.section
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 28, filter: "blur(10px)" }}
      whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.22 }}
      transition={{
        duration: reduceMotion ? 0 : 0.7,
        delay: reduceMotion ? 0 : delay,
        ease: [0.22, 1, 0.36, 1]
      }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

export function HomePage({
  articles,
  leaderboard,
  currentUserLeaderboard,
  snapshot,
  isAuthenticated
}: {
  articles: Article[];
  leaderboard: Array<{
    rank: number;
    userId: string;
    name: string;
    points: number;
    averageCpm: number;
    bestCpm: number;
    streak: number;
    completedCount: number;
    lastFinishedAt: string | null;
  }>;
  currentUserLeaderboard?: {
    rank: number;
    userId: string;
    name: string;
    points: number;
    averageCpm: number;
    bestCpm: number;
    streak: number;
    completedCount: number;
    lastFinishedAt: string | null;
  } | null;
  snapshot?: {
    dailyGoalMinutes: number;
    todayDuration: number;
    recentRecords: HistoryRecord[];
    recentArticleIds: string[];
  } | null;
  isAuthenticated?: boolean;
}) {
  const records = useHistoryStore((state) => state.records);
  const recentArticleIds = useLibraryStore((state) => state.recentArticleIds);
  const dailyGoalMinutes = useSettingsStore((state) => state.dailyGoalMinutes);
  const setDailyGoalMinutes = useSettingsStore((state) => state.setDailyGoalMinutes);
  const reduceMotion = useReducedMotion() ?? false;
  const [liveLeaderboard, setLiveLeaderboard] = useState(leaderboard);
  const [liveCurrentUserLeaderboard, setLiveCurrentUserLeaderboard] = useState(currentUserLeaderboard);

  useEffect(() => {
    if (isAuthenticated && snapshot?.dailyGoalMinutes && snapshot.dailyGoalMinutes !== dailyGoalMinutes) {
      setDailyGoalMinutes(snapshot.dailyGoalMinutes);
    }
  }, [dailyGoalMinutes, isAuthenticated, setDailyGoalMinutes, snapshot?.dailyGoalMinutes]);

  useEffect(() => {
    setLiveLeaderboard(leaderboard);
    setLiveCurrentUserLeaderboard(currentUserLeaderboard);
  }, [currentUserLeaderboard, leaderboard]);

  useEffect(() => {
    const timer = window.setInterval(async () => {
      try {
        const response = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as {
          leaderboard: typeof leaderboard;
          currentUser: typeof currentUserLeaderboard;
        };

        setLiveLeaderboard(data.leaderboard);
        setLiveCurrentUserLeaderboard(data.currentUser);
      } catch {
        // ignore polling failures
      }
    }, 30000);

    return () => window.clearInterval(timer);
  }, [currentUserLeaderboard, leaderboard]);

  const featuredArticles = articles.slice(0, 3);
  const today = new Date().toDateString();
  const localTodayDuration = records
    .filter((record) => new Date(record.finishedAt).toDateString() === today)
    .reduce((sum, record) => sum + record.durationMs, 0);
  const effectiveDailyGoalMinutes = isAuthenticated ? snapshot?.dailyGoalMinutes ?? dailyGoalMinutes : dailyGoalMinutes;
  const effectiveTodayDuration = isAuthenticated ? snapshot?.todayDuration ?? 0 : localTodayDuration;
  const goalProgress = Math.min(effectiveTodayDuration / (effectiveDailyGoalMinutes * 60_000), 1);
  const recentRecords = isAuthenticated ? snapshot?.recentRecords ?? [] : records.slice(0, 3);
  const effectiveRecentArticleIds = isAuthenticated ? snapshot?.recentArticleIds ?? [] : recentArticleIds;
  const recentArticles = effectiveRecentArticleIds
    .map((id) => articles.find((article) => article.id === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 4);
  const marqueeArticles = (recentArticles.length ? recentArticles : featuredArticles).filter(Boolean);
  const headlineLines = [
    [
      { text: "让中文、英文和", accent: false },
      { text: "中英混排", accent: true }
    ],
    [
      { text: "回到真实录入场景里练。", accent: false }
    ]
  ];
  const heroTelemetry = useMemo(
    () => [
      { label: "文章练习", value: `${articles.length}+ 篇`, hint: "中文 / English / Mixed" },
      { label: "输入兼容", value: "IME Ready", hint: "组合输入与上屏代理" },
      { label: "练习方式", value: "Practice + Test", hint: "整篇 / 指定段落 / 限时" }
    ],
    [articles.length]
  );
  const cinematicRows = useMemo(
    () => [
      {
        label: "中文段落",
        value: featuredArticles[0]?.title ?? "城市清晨的慢光",
        progress: 0.78
      },
      {
        label: "English Flow",
        value: featuredArticles[1]?.title ?? "Deep Work Note",
        progress: 0.63
      },
      {
        label: "Mixed Rhythm",
        value: featuredArticles[2]?.title ?? "Museum in the Rain",
        progress: 0.86
      }
    ],
    [featuredArticles]
  );
  const floatingTransition = reduceMotion
    ? { duration: 0 }
    : {
        duration: 7,
        repeat: Infinity,
        ease: "easeInOut"
      };
  const revealTransition = reduceMotion
    ? { duration: 0 }
    : {
        duration: 0.8,
        ease: [0.22, 1, 0.36, 1]
      };

  return (
    <div className="page-width relative pb-14">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[880px] overflow-hidden">
        <div className="home-grid-mask absolute left-0 top-8 h-[680px] w-full rounded-[40px]" />
        <div className="home-ambient-orb home-ambient-orb-left absolute left-[-7%] top-[8%] h-[280px] w-[280px] rounded-full" />
        <div className="home-ambient-orb home-ambient-orb-right absolute right-[-5%] top-[22%] h-[360px] w-[360px] rounded-full" />
        <div className="home-ambient-orb home-ambient-orb-center absolute left-[34%] top-[2%] h-[220px] w-[220px] rounded-full" />
      </div>

      <div className="grid gap-8">
        <section className="home-shimmer relative overflow-hidden rounded-[38px] border border-border/60 bg-panel/92 px-5 py-6 backdrop-blur-sm md:px-8 md:py-8 xl:px-10 xl:py-10">
          <div className="home-panel-noise absolute inset-0 opacity-80" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(20,20,20,0.16),transparent)] dark:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.18),transparent)]" />

          <div className="relative z-10 grid gap-8 xl:grid-cols-[minmax(0,1.08fr)_minmax(340px,0.92fr)] xl:items-start">
            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 30 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={revealTransition}
              className="py-2"
            >
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                transition={floatingTransition}
                className="w-fit"
              >
                <Badge className="mb-5 bg-accentSoft text-accent">Scene 01 · 面向真实文章的打字训练</Badge>
              </motion.div>

              <div className="max-w-5xl space-y-3">
                {headlineLines.map((line, lineIndex) => (
                  <div key={`headline-line-${lineIndex}`} className="flex flex-wrap items-center gap-x-3 gap-y-3">
                    {line.map((chunk, chunkIndex) => (
                      <motion.span
                        key={`${chunk.text}-${chunkIndex}`}
                        initial={
                          reduceMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: 34, rotateX: -70, filter: "blur(10px)" }
                        }
                        animate={
                          reduceMotion
                            ? { opacity: 1 }
                            : { opacity: 1, y: 0, rotateX: 0, filter: "blur(0px)" }
                        }
                        transition={{
                          duration: reduceMotion ? 0 : 0.72,
                          delay: reduceMotion ? 0 : 0.14 + lineIndex * 0.14 + chunkIndex * 0.08,
                          ease: [0.22, 1, 0.36, 1]
                        }}
                        className={
                          chunk.accent
                            ? "inline-flex items-center rounded-full border border-text/12 bg-text/[0.06] px-5 py-2 text-[clamp(2.4rem,4.5vw,5.2rem)] font-medium tracking-[-0.07em] text-text shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                            : "text-[clamp(2.8rem,5vw,6rem)] font-medium tracking-[-0.08em] text-text"
                        }
                      >
                        {chunk.text}
                      </motion.span>
                    ))}
                  </div>
                ))}
              </div>

              <motion.p
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.7,
                  delay: reduceMotion ? 0 : 0.4,
                  ease: [0.22, 1, 0.36, 1]
                }}
                className="mt-6 max-w-3xl text-base leading-8 text-textMuted md:text-lg"
              >
                ZensDaZi 不再让练习停留在随机词拼接，而是把阅读、录入、节奏控制和中英切换重新放回同一个真实场景里。你看到的不只是字符，而是一整段需要稳定完成的内容流。
              </motion.p>

              <motion.div
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.72,
                  delay: reduceMotion ? 0 : 0.52,
                  ease: [0.22, 1, 0.36, 1]
                }}
                className="mt-8 flex flex-wrap gap-3"
              >
                {[
                  {
                    href: "/library",
                    label: "开始练习",
                    variant: "primary" as const
                  },
                  {
                    href: `/practice/${featuredArticles[0]?.id ?? "slow-morning-city"}?mode=test`,
                    label: "文章测试",
                    variant: "secondary" as const
                  },
                  {
                    href: "/about",
                    label: "了解网站",
                    variant: "secondary" as const
                  }
                ].map((item, index) => (
                  <motion.div
                    key={item.label}
                    whileHover={reduceMotion ? undefined : { y: -3, scale: 1.01 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 260, damping: 20, delay: index * 0.03 }}
                  >
                    <ButtonLink href={item.href} size="lg" variant={item.variant}>
                      {item.label}
                    </ButtonLink>
                  </motion.div>
                ))}
              </motion.div>

              <motion.div
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 22 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                transition={{
                  duration: reduceMotion ? 0 : 0.7,
                  delay: reduceMotion ? 0 : 0.66,
                  ease: [0.22, 1, 0.36, 1]
                }}
                className="mt-10 grid gap-4 border-t border-border/60 pt-6 md:grid-cols-3"
              >
                {heroTelemetry.map((item, index) => (
                  <motion.div
                    key={item.label}
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.54, delay: reduceMotion ? 0 : 0.72 + index * 0.08 }}
                    className="border-l border-border/60 pl-4"
                  >
                    <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{item.label}</div>
                    <div className="mt-2 text-2xl font-medium text-text">{item.value}</div>
                    <div className="mt-1 text-sm text-textMuted">{item.hint}</div>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

            <motion.aside
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 24, y: 24 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0, y: 0 }}
              transition={{
                duration: reduceMotion ? 0 : 0.86,
                delay: reduceMotion ? 0 : 0.26,
                ease: [0.22, 1, 0.36, 1]
              }}
              className="relative min-h-[520px]"
            >
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -10, 0], rotate: [0, 0.7, 0] }}
                transition={{ ...floatingTransition, duration: 8.4 }}
                className="surface-strong relative overflow-hidden p-5 shadow-[0_24px_80px_rgba(20,20,20,0.08)]"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_top,rgba(20,20,20,0.09),transparent_72%)] dark:bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.12),transparent_72%)]" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.16em] text-textMuted">Typing Cinema</div>
                      <div className="mt-2 text-lg font-medium text-text">真实录入的动态预演</div>
                    </div>
                    <div className="rounded-full border border-border/70 bg-bg px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-textMuted">
                      Live
                    </div>
                  </div>

                  <div className="mt-6 grid gap-3">
                    {cinematicRows.map((row, index) => (
                      <motion.div
                        key={row.label}
                        initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 18 }}
                        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
                        transition={{ duration: reduceMotion ? 0 : 0.56, delay: reduceMotion ? 0 : 0.32 + index * 0.08 }}
                        className="rounded-[24px] border border-border/70 bg-panel px-4 py-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{row.label}</div>
                          <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">
                            {Math.round(row.progress * 100)}%
                          </div>
                        </div>
                        <div className="mt-2 text-sm font-medium text-text">{row.value}</div>
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-accentSoft">
                          <motion.div
                            initial={reduceMotion ? { width: `${row.progress * 100}%` } : { width: 0 }}
                            animate={{ width: `${row.progress * 100}%` }}
                            transition={{
                              duration: reduceMotion ? 0 : 1.1,
                              delay: reduceMotion ? 0 : 0.48 + index * 0.08,
                              ease: [0.22, 1, 0.36, 1]
                            }}
                            className="home-progress-bar h-full rounded-full"
                          />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>

              <motion.div
                animate={reduceMotion ? undefined : { y: [0, 12, 0], rotate: [0, -1.2, 0] }}
                transition={{ ...floatingTransition, duration: 9.2, delay: 0.8 }}
                className="surface-strong absolute right-0 top-[48%] w-full max-w-[320px] overflow-hidden p-5 shadow-[0_24px_80px_rgba(20,20,20,0.08)] xl:right-[-1.5rem]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">今日目标</div>
                    <div className="mt-2 text-3xl font-medium text-text">{Math.round(goalProgress * 100)}%</div>
                    <div className="mt-2 text-sm leading-7 text-textMuted">
                      今日已练习 {Math.round(effectiveTodayDuration / 60000)} / {effectiveDailyGoalMinutes} 分钟
                    </div>
                  </div>

                  <motion.div
                    animate={reduceMotion ? undefined : { rotate: 360 }}
                    transition={reduceMotion ? undefined : { duration: 18, repeat: Infinity, ease: "linear" }}
                    className="relative h-24 w-24 shrink-0 rounded-full border border-border/70 bg-panel"
                    style={{
                      background: `conic-gradient(hsl(var(--text)) ${Math.max(goalProgress * 360, 12)}deg, hsl(var(--accent-soft)) 0deg)`
                    }}
                  >
                    <div className="absolute inset-[10px] rounded-full bg-panelStrong" />
                    <div className="absolute inset-0 grid place-items-center text-[11px] uppercase tracking-[0.16em] text-textMuted">
                      Goal
                    </div>
                  </motion.div>
                </div>

                <div className="mt-5 rounded-[22px] border border-border/70 bg-bg px-4 py-4">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
                    <Target size={13} />
                    Session Pulse
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <motion.span
                        key={`pulse-${index}`}
                        animate={reduceMotion ? undefined : { scaleY: [0.42, 1, 0.56] }}
                        transition={{
                          duration: reduceMotion ? 0 : 1.2,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: index * 0.12
                        }}
                        className="block h-8 w-1.5 origin-bottom rounded-full bg-text/55"
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            </motion.aside>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <RevealSection reduceMotion={reduceMotion} delay={0.04} className="surface overflow-hidden p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2 text-xl font-medium">
                <Clock3 size={18} />
                最近练习
              </CardTitle>
              <CardDescription>从最近结果直接续练，或者回到文章库切到一篇新的文章。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-3">
              <AnimatePresence initial={false}>
                {recentRecords.length ? (
                  recentRecords.map((record, index) => (
                    <motion.div
                      key={record.id}
                      layout
                      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -12 }}
                      transition={{
                        duration: reduceMotion ? 0 : 0.42,
                        delay: reduceMotion ? 0 : index * 0.06
                      }}
                      whileHover={reduceMotion ? undefined : { y: -3, backgroundColor: "rgba(127,127,127,0.04)" }}
                      className="rounded-[22px] border border-transparent px-4 py-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="truncate text-base font-medium text-text">{record.articleTitle}</div>
                          <div className="mt-1 text-sm leading-7 text-textMuted">
                            {record.mode === "practice" ? "练习" : "测试"} · {record.cpm} CPM · {formatAccuracy(record.accuracy)}
                          </div>
                        </div>
                        <div className="shrink-0 text-sm text-textMuted">{formatDuration(record.durationMs)}</div>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <motion.div
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                    whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="rounded-[24px] border border-border/70 bg-panelStrong px-4 py-5 text-sm leading-7 text-textMuted"
                  >
                    你还没有任何练习记录。建议先从文章库挑一篇短文，让当前字符高亮、真实段落输入和中英切换一起进入状态。
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </RevealSection>

          <RevealSection reduceMotion={reduceMotion} delay={0.1} className="surface overflow-hidden p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2 text-xl font-medium">
                <BarChart3 size={18} />
                推荐起步文章
              </CardTitle>
              <CardDescription>先练节奏清晰、停顿自然的文章，再逐步切到更长、更复杂的混排内容。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4">
              {featuredArticles.map((article, index) => (
                <motion.div
                  key={article.id}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 18 }}
                  whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.08 }}
                  whileHover={reduceMotion ? undefined : { y: -4 }}
                  className="home-shimmer rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="truncate text-base font-medium text-text">{article.title}</div>
                      <div className="mt-2 text-sm leading-7 text-textMuted">
                        {article.category} · {article.difficulty} · {article.estimatedMinutes} 分钟
                      </div>
                      <div className="mt-2 text-sm leading-7 text-textMuted">
                        {article.description}
                      </div>
                    </div>
                    <motion.div whileHover={reduceMotion ? undefined : { x: 3 }} className="shrink-0">
                      <ButtonLink href={`/practice/${article.id}?mode=practice`} variant="secondary" size="sm">
                        练习
                      </ButtonLink>
                    </motion.div>
                  </div>
                </motion.div>
              ))}
            </div>
          </RevealSection>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <RevealSection reduceMotion={reduceMotion} delay={0.06} className="surface overflow-hidden p-6 md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-lg font-medium">
                  <Flame size={16} />
                  最近浏览的文章轨迹
                </div>
                <div className="mt-2 text-sm leading-7 text-textMuted">
                  把最近看过的文章串成一条动态轨迹，下一次回来可以直接接着练。
                </div>
              </div>
              <div className="rounded-full border border-border/70 bg-panelStrong px-3 py-1 text-[11px] uppercase tracking-[0.16em] text-textMuted">
                Drift
              </div>
            </div>

            <div className="mt-6 overflow-hidden rounded-[24px] border border-border/70 bg-panelStrong py-4">
              <motion.div
                animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
                transition={reduceMotion ? undefined : { duration: 20, repeat: Infinity, ease: "linear" }}
                className="flex w-max gap-3 px-4"
              >
                {[...marqueeArticles, ...marqueeArticles].map((article, index) => (
                  <ButtonLink
                    key={`${article.id}-${index}`}
                    href={`/practice/${article.id}?mode=practice`}
                    variant="secondary"
                    size="sm"
                    className="shrink-0"
                  >
                    {article.title}
                  </ButtonLink>
                ))}
              </motion.div>
            </div>
          </RevealSection>

          <RevealSection reduceMotion={reduceMotion} delay={0.12} className="surface overflow-hidden p-6 md:p-7">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-lg font-medium">
                  <Trophy size={16} />
                  积分排行榜
                </div>
                <div className="mt-2 text-sm leading-7 text-textMuted">
                  关注稳定练习的积累，而不是只盯一次性爆发的速度。
                </div>
              </div>
              <ButtonLink href="/leaderboard" variant="secondary" size="sm">
                查看完整榜单
              </ButtonLink>
            </div>

            {isAuthenticated && liveCurrentUserLeaderboard ? (
              <motion.div
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                whileInView={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mt-6 rounded-[24px] border border-border/70 bg-panelStrong px-4 py-4"
              >
                <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">我的位置</div>
                <div className="mt-2 text-2xl font-medium text-text">#{liveCurrentUserLeaderboard.rank}</div>
                <div className="mt-2 text-sm leading-7 text-textMuted">
                  {formatNumber(liveCurrentUserLeaderboard.points)} 分 · 平均 {liveCurrentUserLeaderboard.averageCpm} CPM · 连续{" "}
                  {liveCurrentUserLeaderboard.streak} 天
                </div>
              </motion.div>
            ) : null}

            <div className="mt-6 grid gap-3">
              {liveLeaderboard.length ? (
                liveLeaderboard.map((item, index) => (
                  <motion.div
                    key={item.userId}
                    layout
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 18 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.44, delay: reduceMotion ? 0 : index * 0.05 }}
                    whileHover={reduceMotion ? undefined : { x: 4 }}
                    className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-text">
                          #{item.rank} {item.name}
                        </div>
                        <div className="mt-1 text-sm leading-7 text-textMuted">
                          {formatNumber(item.points)} 分 · 最佳 {item.bestCpm} CPM · 连续 {item.streak} 天
                        </div>
                      </div>
                      <ArrowUpRight size={16} className="shrink-0 text-textMuted" />
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-5 text-sm leading-7 text-textMuted">
                  还没有可展示的排行榜数据。
                </div>
              )}
            </div>
          </RevealSection>
        </div>

        <RevealSection reduceMotion={reduceMotion} delay={0.08} className="surface overflow-hidden px-5 py-5 md:px-7 md:py-6">
          <div className="flex flex-wrap items-center gap-3 text-sm text-textMuted">
            <div className="flex items-center gap-2 text-text">
              <Waves size={15} />
              高频练习信号
            </div>
            {[
              "真实段落节奏",
              "中文输入法兼容",
              "English sentence flow",
              "中英混排切换",
              "段落与整篇双模式",
              "结果分析与历史回放"
            ].map((item, index) => (
              <motion.span
                key={item}
                animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
                transition={{
                  duration: reduceMotion ? 0 : 2.6,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: index * 0.14
                }}
                className="rounded-full border border-border/70 bg-panelStrong px-3 py-1.5"
              >
                {item}
              </motion.span>
            ))}
          </div>
        </RevealSection>
      </div>
    </div>
  );
}
