"use client";

import { PlayCircle, Timer } from "lucide-react";

import { Button } from "@/components/ui/button";

interface TestSetupOverlayProps {
  open: boolean;
  paragraphCount: number;
  paragraphIndex: number;
  onParagraphChange: (value: number) => void;
  onStart: (preset: "article" | "paragraph" | 60 | 180 | 300) => void;
}

export function TestSetupOverlay({
  open,
  paragraphCount,
  paragraphIndex,
  onParagraphChange,
  onStart
}: TestSetupOverlayProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-bg/64 px-5 py-10 md:px-8">
      <div className="w-full max-w-3xl border border-border/70 bg-panel px-6 py-6 md:px-8 md:py-8">
        <div className="text-sm uppercase tracking-[0.24em] text-textMuted">Test Setup</div>
        <h2 className="mt-3 text-3xl font-medium tracking-[-0.04em]">选择测试方式</h2>
        <p className="mt-3 max-w-2xl text-base leading-8 text-textMuted">
          测试开始前会自动倒计时 3、2、1。支持全文完成、限时模式和指定段落测试。
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[["article", "按文章完成"], [60, "1 分钟"], [180, "3 分钟"], [300, "5 分钟"]].map(([preset, label]) => (
            <button
              key={String(preset)}
              className="border border-border/70 px-4 py-5 text-left transition hover:bg-text/[0.02]"
              onClick={() => onStart(preset as "article" | 60 | 180 | 300)}
            >
              <div className="flex items-center gap-2 text-sm text-textMuted">
                <Timer size={15} />
                测试模式
              </div>
              <div className="mt-3 text-xl font-medium">{label}</div>
            </button>
          ))}
        </div>

        <div className="mt-8 border-t border-border/60 pt-6">
          <div className="text-sm text-textMuted">指定段落</div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select
              value={paragraphIndex}
              onChange={(event) => onParagraphChange(Number(event.target.value))}
              className="h-10 min-w-[160px] rounded-full border border-border bg-transparent px-4 text-sm"
            >
              {Array.from({ length: paragraphCount }).map((_, index) => (
                <option key={index} value={index}>
                  第 {index + 1} 段
                </option>
              ))}
            </select>
              <Button onClick={() => onStart("paragraph")}>
                <PlayCircle size={14} />
                开始段落测试
              </Button>
            </div>
        </div>
      </div>
    </div>
  );
}
