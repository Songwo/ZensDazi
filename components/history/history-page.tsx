"use client";

import { useEffect, useMemo, useState } from "react";
import { History, Trash2 } from "lucide-react";

import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { formatAccuracy, formatDuration } from "@/lib/utils";
import { useHistoryStore } from "@/store/history-store";
import { useSettingsStore } from "@/store/settings-store";
import type { HistoryRecord } from "@/types";

export function HistoryPage({
  initialRecords,
  snapshot,
  isAuthenticated
}: {
  initialRecords?: HistoryRecord[];
  snapshot?: {
    dailyGoalMinutes: number;
    todayDuration: number;
  } | null;
  isAuthenticated?: boolean;
}) {
  const localRecords = useHistoryStore((state) => state.records);
  const deleteRecord = useHistoryStore((state) => state.deleteRecord);
  const clearAll = useHistoryStore((state) => state.clearAll);
  const dailyGoalMinutes = useSettingsStore((state) => state.dailyGoalMinutes);
  const setDailyGoalMinutes = useSettingsStore((state) => state.setDailyGoalMinutes);
  const [modeFilter, setModeFilter] = useState<"all" | "practice" | "test">("all");

  const records = useMemo(
    () => (isAuthenticated ? initialRecords ?? [] : localRecords),
    [initialRecords, isAuthenticated, localRecords]
  );
  const filteredRecords = useMemo(
    () => records.filter((record) => modeFilter === "all" || record.mode === modeFilter),
    [modeFilter, records]
  );

  useEffect(() => {
    if (isAuthenticated && snapshot?.dailyGoalMinutes && snapshot.dailyGoalMinutes !== dailyGoalMinutes) {
      setDailyGoalMinutes(snapshot.dailyGoalMinutes);
    }
  }, [dailyGoalMinutes, isAuthenticated, setDailyGoalMinutes, snapshot?.dailyGoalMinutes]);

  const todayDuration = isAuthenticated
    ? snapshot?.todayDuration ?? 0
    : records
        .filter((record) => new Date(record.finishedAt).toDateString() === new Date().toDateString())
        .reduce((sum, record) => sum + record.durationMs, 0);

  const averageCpm = records.length
    ? Math.round(records.reduce((sum, record) => sum + record.cpm, 0) / records.length)
    : 0;

  return (
    <div className="page-width grid gap-8 pb-14">
      <section className="border-b border-border/60 pb-6">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
          <History size={13} />
          练习记录
        </div>
        <h1 className="mt-3 text-[clamp(2.2rem,4vw,4rem)] font-medium tracking-[-0.06em]">你的输入历史</h1>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-textMuted">
          <span>总练习 {records.length}</span>
          <span>平均速度 {averageCpm} CPM</span>
          <span>今日完成 {Math.min(Math.round((todayDuration / (Math.max(dailyGoalMinutes, 1) * 60_000)) * 100), 999)}%</span>
          <span>今日 {Math.round(todayDuration / 60000)} / {dailyGoalMinutes} 分钟</span>
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-5">
        <div className="flex gap-2">
          {["all", "practice", "test"].map((value) => (
            <button
              key={value}
              onClick={() => setModeFilter(value as typeof modeFilter)}
              className={`rounded-full px-4 py-2 text-sm transition ${
                modeFilter === value
                  ? "border border-text/18 text-text"
                  : "border border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
            >
              {value === "all" ? "全部" : value === "practice" ? "练习" : "测试"}
            </button>
          ))}
        </div>
        {!isAuthenticated && records.length ? (
          <button
            onClick={clearAll}
            className="rounded-full border border-border px-4 py-2 text-sm text-textMuted transition hover:border-text/16 hover:text-text"
          >
            清空记录
          </button>
        ) : null}
      </section>

      <div className="grid gap-4">
        {filteredRecords.length ? (
          filteredRecords.map((record) => (
            <article key={record.id} className="border-b border-border/60 py-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xl font-medium tracking-[-0.03em]">{record.articleTitle}</div>
                  <div className="mt-2 text-sm text-textMuted">
                    {record.mode === "practice" ? "练习" : "测试"} · {record.language} · {formatDuration(record.durationMs)}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-sm text-textMuted">
                    <span>速度 {record.cpm} CPM</span>
                    <span>准确率 {formatAccuracy(record.accuracy)}</span>
                    <span>错误数 {record.mistakeCount}</span>
                    <span>进度 {Math.round(record.progress * 100)}%</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <ButtonLink href={`/results?recordId=${record.id}`} variant="secondary" size="sm">
                    查看详情
                  </ButtonLink>
                  <ButtonLink href={`/practice/${record.articleId}?mode=${record.mode}`} size="sm">
                    再练一次
                  </ButtonLink>
                  {!isAuthenticated ? (
                    <button
                      onClick={() => deleteRecord(record.id)}
                      className="inline-flex h-8 items-center gap-2 rounded-full border border-border px-3.5 text-[13px] text-textMuted transition hover:border-text/16 hover:text-text"
                    >
                      <Trash2 size={15} />
                      删除
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))
        ) : (
          <Card className="p-8">
            <div className="text-lg font-medium">还没有历史记录</div>
            <div className="mt-2 text-sm leading-7 text-textMuted">
              {isAuthenticated
                ? "登录后完成一篇文章，这里就会显示你的跨设备练习记录。"
                : "先去文章库挑一篇文章开始练习。完成后会自动保存在本地，并支持再练一次。"}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
