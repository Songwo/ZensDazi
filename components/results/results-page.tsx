"use client";

import { Crown, Gauge, RotateCcw, Sparkles, Target, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useHydrated } from "@/hooks/useHydrated";
import { formatAccuracy, formatDuration } from "@/lib/utils";
import { useHistoryStore } from "@/store/history-store";
import { useSessionStore } from "@/store/session-store";
import type { HistoryRecord } from "@/types";

export function ResultsPage({ recordId, initialRecord }: { recordId?: string; initialRecord?: HistoryRecord | null }) {
  const hydrated = useHydrated();
  const getRecord = useHistoryStore((state) => state.getRecord);
  const latestRecordId = useSessionStore((state) => state.latestRecordId);

  const localRecord = (recordId ? getRecord(recordId) : null) ?? (latestRecordId ? getRecord(latestRecordId) : null);
  const record = initialRecord ?? localRecord;
  const strongestError = record?.errorHeatmap[0] ?? null;

  if (!hydrated && !initialRecord) {
    return (
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <Card className="p-8">正在读取结果...</Card>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="mx-auto max-w-4xl px-5 md:px-8">
        <Card className="p-8">
          <CardHeader className="p-0">
            <CardTitle>未找到结果记录</CardTitle>
            <CardDescription>可能是记录不存在、当前账号无权访问，或者本地记录已被清理。</CardDescription>
          </CardHeader>
          <div className="mt-6">
            <ButtonLink href="/library">返回文章库</ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-width grid gap-8 pb-14">
      <section className="border-b border-border/60 pb-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{record.mode === "practice" ? "练习完成" : "测试完成"}</Badge>
          {record.brokeBest ? (
            <Badge>
              <Crown size={13} />
              打破个人最佳
            </Badge>
          ) : null}
        </div>
        <h1 className="mt-4 text-[clamp(2.4rem,4vw,4.8rem)] font-medium tracking-[-0.06em]">{record.articleTitle}</h1>
        <p className="mt-4 max-w-3xl text-base leading-8 text-textMuted">
          {record.articleDescription ?? "这次训练已经保存。你可以直接再练一次，或者切回文章库开始新的文章。"}
        </p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-textMuted">
          <span>用时 {formatDuration(record.durationMs)}</span>
          <span>速度 {record.cpm} CPM</span>
          <span>准确率 {formatAccuracy(record.accuracy)}</span>
          <span>错误 {record.mistakeCount}</span>
          <span>字符 {record.totalChars}</span>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={`/practice/${record.articleId}?mode=${record.mode}`} size="sm">
            <RotateCcw size={14} />
            再来一次
          </ButtonLink>
          <ButtonLink href={`/practice/${record.articleId}?mode=practice`} variant="secondary" size="sm">
            继续练习该文章
          </ButtonLink>
          <ButtonLink href="/library" variant="secondary" size="sm">
            返回文章库
          </ButtonLink>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "总字符", value: record.totalChars, icon: Sparkles },
          { label: "正确字符", value: record.correctChars, icon: Target },
          { label: "错误次数", value: record.mistakeCount, icon: TriangleAlert },
          { label: "WPM", value: record.wpm, icon: Gauge }
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="border-l border-border/60 pl-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <Icon size={13} />
              {label}
            </div>
            <div className="mt-2 text-3xl font-medium">{value}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="border-t border-border/60 pt-6">
          <CardHeader className="p-0">
            <CardTitle className="text-xl font-medium">段落表现</CardTitle>
            <CardDescription>用于查看哪一段最稳，哪一段更容易掉速或出错。</CardDescription>
          </CardHeader>
          <div className="mt-6 grid gap-3">
            {record.paragraphStats.map((item) => (
              <div key={item.paragraphIndex} className="border-b border-border/60 py-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium">第 {item.paragraphIndex + 1} 段</div>
                    <div className="mt-1 text-sm text-textMuted">
                      正确 {item.correctChars} · 错误 {item.mistakeCount}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-medium">{formatAccuracy(item.accuracy)}</div>
                    <div className="text-sm text-textMuted">准确率</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-8 border-l border-border/60 pl-6">
          <section>
            <CardHeader className="p-0">
              <CardTitle className="text-xl font-medium">错误分布</CardTitle>
              <CardDescription>最容易出错的字符与替代字符。</CardDescription>
            </CardHeader>
            <div className="mt-6 grid gap-3">
              {record.errorHeatmap.length ? (
                record.errorHeatmap.map((item) => (
                  <div key={`${item.target}-${item.actual}`} className="border-b border-border/60 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <div className="text-sm text-textMuted">
                        目标字符 <span className="font-medium text-text">{item.target}</span> 被录入为{" "}
                        <span className="font-medium text-text">{item.actual}</span>
                      </div>
                      <div className="text-lg font-medium">{item.count}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-sm leading-7 text-textMuted">
                  这次结果里没有明显的错误分布，输入表现比较稳定。
                </div>
              )}
            </div>
          </section>

          <section>
            <CardHeader className="p-0">
              <CardTitle className="text-xl font-medium">最易出错项</CardTitle>
              <CardDescription>快速定位最值得复盘的字符。</CardDescription>
            </CardHeader>
            <div className="mt-6">
              {strongestError ? (
                <>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">目标字符</div>
                  <div className="mt-2 text-3xl font-medium">{strongestError.target}</div>
                  <div className="mt-3 text-sm text-textMuted">
                    最常被录入为 {strongestError.actual}，共出现 {strongestError.count} 次。
                  </div>
                </>
              ) : (
                <div className="text-sm leading-7 text-textMuted">本次没有明显集中错误字符。</div>
              )}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
