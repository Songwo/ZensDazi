"use client";

import { useMemo } from "react";

import { Card } from "@/components/ui/card";
import { getKeySuggestion, keyboardRows } from "@/lib/keyboard";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";

interface VirtualKeyboardProps {
  currentChar: string | null;
}

const leftKeys = new Set(["1", "2", "3", "4", "5", "Q", "W", "E", "R", "T", "A", "S", "D", "F", "G", "Z", "X", "C", "V", "B"]);
const rightKeys = new Set(["6", "7", "8", "9", "0", "Y", "U", "I", "O", "P", "H", "J", "K", "L", "N", "M", ";", "'", "[", "]", ",", ".", "/", "-", "="]);

export function VirtualKeyboard({ currentChar }: VirtualKeyboardProps) {
  const showFingerHints = useSettingsStore((state) => state.showFingerHints);
  const showHandZones = useSettingsStore((state) => state.showHandZones);
  const toggleFingerHints = useSettingsStore((state) => state.toggleFingerHints);
  const toggleHandZones = useSettingsStore((state) => state.toggleHandZones);
  const hint = useMemo(() => getKeySuggestion(currentChar), [currentChar]);

  if (!hint) {
    return null;
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">虚拟键盘 / 指法提示</div>
          <div className="mt-1 text-sm text-textMuted">
            {hint.isImeProxy ? "当前字符建议通过输入法完成上屏。" : `当前建议按键：${hint.display}`}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className={`rounded-full px-4 py-2 text-sm transition ${
              showFingerHints ? "bg-accentSoft text-accent" : "border border-border bg-panelStrong text-textMuted"
            }`}
            onClick={toggleFingerHints}
          >
            指法提示
          </button>
          <button
            className={`rounded-full px-4 py-2 text-sm transition ${
              showHandZones ? "bg-accentSoft text-accent" : "border border-border bg-panelStrong text-textMuted"
            }`}
            onClick={toggleHandZones}
          >
            左右手分区
          </button>
        </div>
      </div>

      {hint.isImeProxy ? (
        <div className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5 text-sm leading-7 text-textMuted">
          中文字符没有固定物理按键映射，此处更适合作为上屏辅助提示。建议保持输入法候选栏稳定，关注当前字符、标点与空格的准确率。
        </div>
      ) : (
        <div className="grid gap-3">
          {keyboardRows.map((row, rowIndex) => (
            <div key={rowIndex} className="flex gap-2">
              {row.map((key) => {
                const isActive = key === hint.label;
                const isSpace = key === "SPACE";
                const handTone = leftKeys.has(key)
                  ? "bg-[rgba(98,124,104,0.08)]"
                  : rightKeys.has(key)
                    ? "bg-[rgba(140,152,142,0.08)]"
                    : "";

                return (
                  <div
                    key={key}
                    className={cn(
                      "flex h-12 items-center justify-center rounded-2xl border border-border/70 bg-panelStrong px-4 text-sm text-textMuted transition",
                      isSpace && "min-w-[220px] flex-1",
                      !isSpace && "min-w-[48px]",
                      showHandZones && !isSpace && handTone,
                      showFingerHints && isActive && "ring-2 ring-white/20",
                      isActive && "border-accent/40 bg-accent text-white shadow-[0_18px_30px_rgba(46,108,78,0.18)]"
                    )}
                  >
                    {isSpace ? "Space" : key}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {showFingerHints && !hint.isImeProxy ? (
        <div className="mt-4 rounded-[20px] border border-border/60 bg-panelStrong px-4 py-3 text-sm text-textMuted">
          当前建议手区：{hint.hand === "left" ? "左手" : hint.hand === "right" ? "右手" : "拇指"}
        </div>
      ) : null}
    </Card>
  );
}
