"use client";

import { formatAccuracy, formatDuration } from "@/lib/utils";
import type { TestPreset, TypingMetrics, TypingMode } from "@/types";

const presetLabelMap: Record<string, string> = {
  article: "按文章完成",
  paragraph: "指定段落"
};

interface StatusBarProps {
  articleTitle: string;
  metaText: string;
  mode: TypingMode;
  metrics: TypingMetrics;
  preset: TestPreset;
  remainingMs: number | null;
  isPaused: boolean;
  isComposing: boolean;
  activeParagraphIndex: number;
  totalParagraphs: number;
}

export function StatusBar({
  articleTitle,
  metaText,
  mode,
  metrics,
  preset,
  remainingMs,
  isPaused,
  isComposing,
  activeParagraphIndex,
  totalParagraphs
}: StatusBarProps) {
  const presetLabel = typeof preset === "number" ? `${preset / 60} 分钟限时` : presetLabelMap[preset];
  const inlineItems = [
    `时间 ${formatDuration(metrics.elapsedMs)}`,
    `速度 ${metrics.cpm} CPM`,
    `准确率 ${formatAccuracy(metrics.accuracy)}`,
    `错误 ${metrics.mistakeCount}`,
    `进度 ${Math.round(metrics.progress * 100)}%`
  ];

  if (remainingMs !== null) {
    inlineItems.push(`剩余 ${formatDuration(remainingMs)}`);
  }

  return (
    <section className="border-b border-border/60 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flow-wrap-safe text-[11px] uppercase tracking-[0.16em] text-textMuted">
            {mode === "practice" ? "Practice" : "Test"} / {presetLabel} / 第 {activeParagraphIndex + 1} / {Math.max(totalParagraphs, 1)} 段 / {isPaused ? "暂停中" : isComposing ? "组合中" : "输入中"}
          </div>
          <h1 className="flow-wrap-safe mt-3 text-[clamp(2rem,3vw,3.8rem)] font-medium tracking-[-0.05em] text-text">
            {articleTitle}
          </h1>
          <p className="flow-wrap-safe mt-3 max-w-5xl text-sm leading-7 text-textMuted">{metaText}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-textMuted md:gap-x-6">
        {inlineItems.map((item) => (
          <span key={item} className="flow-wrap-safe relative pr-4 last:pr-0 md:pr-6">
            <span className="text-text">{item}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
