"use client";

import { useState, useTransition } from "react";
import {
  Eye,
  EyeOff,
  Keyboard,
  Moon,
  Pause,
  Play,
  RefreshCcw,
  Sparkles,
  Sun,
  Type,
  Volume2,
  VolumeX
} from "lucide-react";

import { updateDailyGoalMinutesAction } from "@/app/library/actions";
import { Button } from "@/components/ui/button";
import { clamp } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";

interface ControlDockProps {
  isPaused: boolean;
  segmentMode: "full" | "paragraph";
  paragraphIndex: number;
  paragraphCount: number;
  autoAdvance: boolean;
  isAuthenticated?: boolean;
  onRestart: () => void;
  onPauseToggle: () => void;
  onSegmentModeChange: (value: "full" | "paragraph") => void;
  onParagraphChange: (value: number) => void;
  onAutoAdvanceChange: (value: boolean) => void;
}

export function ControlDock({
  isPaused,
  segmentMode,
  paragraphIndex,
  paragraphCount,
  autoAdvance,
  isAuthenticated,
  onRestart,
  onPauseToggle,
  onSegmentModeChange,
  onParagraphChange,
  onAutoAdvanceChange
}: ControlDockProps) {
  const theme = useSettingsStore((state) => state.theme);
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);
  const showKeyboard = useSettingsStore((state) => state.showKeyboard);
  const toggleKeyboard = useSettingsStore((state) => state.toggleKeyboard);
  const highlightMode = useSettingsStore((state) => state.highlightMode);
  const setHighlightMode = useSettingsStore((state) => state.setHighlightMode);
  const fontScale = useSettingsStore((state) => state.fontScale);
  const setFontScale = useSettingsStore((state) => state.setFontScale);
  const lineHeight = useSettingsStore((state) => state.lineHeight);
  const setLineHeight = useSettingsStore((state) => state.setLineHeight);
  const focusMode = useSettingsStore((state) => state.focusMode);
  const toggleFocusMode = useSettingsStore((state) => state.toggleFocusMode);
  const soundEnabled = useSettingsStore((state) => state.soundEnabled);
  const soundVolume = useSettingsStore((state) => state.soundVolume);
  const toggleSound = useSettingsStore((state) => state.toggleSound);
  const setSoundVolume = useSettingsStore((state) => state.setSoundVolume);
  const dailyGoalMinutes = useSettingsStore((state) => state.dailyGoalMinutes);
  const setDailyGoalMinutes = useSettingsStore((state) => state.setDailyGoalMinutes);
  const [isSavingDailyGoal, startSavingDailyGoal] = useTransition();
  const [dailyGoalError, setDailyGoalError] = useState<string | null>(null);

  const handleDailyGoalChange = (nextValue: number) => {
    const previousValue = dailyGoalMinutes;
    const normalizedValue = Math.round(clamp(nextValue, 5, 180));

    setDailyGoalError(null);
    setDailyGoalMinutes(normalizedValue);

    if (!isAuthenticated) {
      return;
    }

    startSavingDailyGoal(async () => {
      try {
        const result = await updateDailyGoalMinutesAction(normalizedValue);
        setDailyGoalMinutes(result.dailyGoalMinutes);
      } catch {
        setDailyGoalMinutes(previousValue);
        setDailyGoalError("同步失败");
      }
    });
  };

  return (
    <section className="border-t border-border/60 pt-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onRestart}>
          <RefreshCcw size={14} />
          重来
        </Button>
        <Button variant="secondary" size="sm" onClick={onPauseToggle}>
          {isPaused ? <Play size={14} /> : <Pause size={14} />}
          {isPaused ? "继续" : "暂停"}
        </Button>
        <Button variant="secondary" size="sm" onClick={toggleKeyboard}>
          <Keyboard size={14} />
          {showKeyboard ? "隐藏键盘" : "显示键盘"}
        </Button>
        <Button variant="secondary" size="sm" onClick={toggleFocusMode}>
          <Sparkles size={14} />
          {focusMode ? "退出专注" : "专注模式"}
        </Button>
        <Button variant="secondary" size="sm" onClick={toggleTheme}>
          {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
          {theme === "light" ? "深色" : "浅色"}
        </Button>
        <Button variant="secondary" size="sm" onClick={toggleSound}>
          {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          {soundEnabled ? "键音开" : "键音关"}
        </Button>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4 text-[13px] text-textMuted">
        <label className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em]">范围</span>
          <div className="flex gap-2">
            <button
              className={`inline-flex h-8 items-center rounded-full border px-3 transition ${
                segmentMode === "full"
                  ? "border-text/18 text-text"
                  : "border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
              onClick={() => onSegmentModeChange("full")}
            >
              全文
            </button>
            <button
              className={`inline-flex h-8 items-center rounded-full border px-3 transition ${
                segmentMode === "paragraph"
                  ? "border-text/18 text-text"
                  : "border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
              onClick={() => onSegmentModeChange("paragraph")}
            >
              单段
            </button>
          </div>
        </label>

        <label className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em]">段落</span>
          <select
            value={paragraphIndex}
            onChange={(event) => onParagraphChange(Number(event.target.value))}
            className="h-8 min-w-[138px] rounded-full border border-border bg-transparent px-3 text-[13px] text-text"
          >
            {Array.from({ length: paragraphCount }).map((_, index) => (
              <option key={index} value={index}>
                第 {index + 1} 段
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em]">高亮</span>
          <div className="flex gap-2">
            <button
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 transition ${
                highlightMode === "char"
                  ? "border-text/18 text-text"
                  : "border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
              onClick={() => setHighlightMode("char")}
            >
              <Eye size={13} />
              逐字
            </button>
            <button
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 transition ${
                highlightMode === "paragraph"
                  ? "border-text/18 text-text"
                  : "border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
              onClick={() => setHighlightMode("paragraph")}
            >
              <EyeOff size={13} />
              段落
            </button>
          </div>
        </label>

        <label className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em]">自动切段</span>
          <button
            className={`inline-flex h-8 items-center rounded-full border px-3 transition ${
              autoAdvance
                ? "border-text/18 text-text"
                : "border-border text-textMuted hover:border-text/16 hover:text-text"
            }`}
            onClick={() => onAutoAdvanceChange(!autoAdvance)}
          >
            {autoAdvance ? "已开启" : "已关闭"}
          </button>
        </label>

        <div className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em] text-textMuted">阅读参数</span>
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <button
              className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text"
              onClick={() => setFontScale(Math.max(0.9, fontScale - 0.1))}
            >
              <Type size={13} />
              字号 -
            </button>
            <button
              className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text"
              onClick={() => setFontScale(Math.min(1.5, fontScale + 0.1))}
            >
              <Type size={13} />
              字号 +
            </button>
            <button
              className="inline-flex h-8 items-center rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text"
              onClick={() => setLineHeight(Math.max(1.5, lineHeight - 0.1))}
            >
              行距紧凑
            </button>
            <button
              className="inline-flex h-8 items-center rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text"
              onClick={() => setLineHeight(Math.min(2.3, lineHeight + 0.1))}
            >
              行距宽松
            </button>
          </div>
        </div>

        <div className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em] text-textMuted">每日目标</span>
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <button
              className="inline-flex h-8 items-center rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => handleDailyGoalChange(dailyGoalMinutes - 5)}
              disabled={isSavingDailyGoal}
            >
              -5 分钟
            </button>
            <input
              type="range"
              min={5}
              max={180}
              step={5}
              value={dailyGoalMinutes}
              onChange={(event) => handleDailyGoalChange(Number(event.target.value))}
              aria-label="每日目标时长"
              className="h-1.5 w-28 cursor-pointer accent-text disabled:cursor-not-allowed"
              disabled={isSavingDailyGoal}
            />
            <button
              className="inline-flex h-8 items-center rounded-full border border-border px-3 text-textMuted transition hover:border-text/16 hover:text-text disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => handleDailyGoalChange(dailyGoalMinutes + 5)}
              disabled={isSavingDailyGoal}
            >
              +5 分钟
            </button>
            <span className="min-w-[4.5rem] text-text">{dailyGoalMinutes} 分钟</span>
            {isSavingDailyGoal ? <span>同步中...</span> : null}
            {dailyGoalError ? <span className="text-statusError">{dailyGoalError}</span> : null}
          </div>
        </div>

        <div className="grid gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.14em] text-textMuted">键音反馈</span>
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <button
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 transition ${
                soundEnabled
                  ? "border-text/18 text-text"
                  : "border-border text-textMuted hover:border-text/16 hover:text-text"
              }`}
              onClick={toggleSound}
            >
              {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              {soundEnabled ? "已开启" : "已关闭"}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(soundVolume * 100)}
              onChange={(event) => setSoundVolume(Number(event.target.value) / 100)}
              aria-label="键音音量"
              className="h-1.5 w-28 cursor-pointer accent-text disabled:cursor-not-allowed"
              disabled={!soundEnabled}
            />
            <span className="min-w-[3rem] text-text">{Math.round(soundVolume * 100)}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}
