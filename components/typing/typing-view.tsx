"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { describeVisibleCharacter } from "@/lib/typing-engine";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";
import type { ParagraphMeta, ParagraphStats, TypingCommitEvent } from "@/types";

interface TypingViewProps {
  inputRef: React.RefObject<HTMLTextAreaElement>;
  composingText: string;
  targetParagraphs: ParagraphMeta[];
  targetText: string;
  typedText: string;
  activeParagraphIndex: number;
  currentExpectedChar: string | null;
  hasStarted: boolean;
  isPaused: boolean;
  isComposing: boolean;
  countdown: number | null;
  onFocus: () => void;
  onInput: (value: string) => void;
  onCompositionStart: () => void;
  onCompositionUpdate: (value: string) => void;
  onCompositionEnd: (value: string) => void;
  lastCommitEvent: TypingCommitEvent | null;
  lastParagraphFeedback: ParagraphStats | null;
}

interface FeedbackStrip {
  id: string;
  label: string;
  detail: string;
  tone: "neutral" | "warning" | "success";
}

function createCommitFeedback(commit: TypingCommitEvent): FeedbackStrip | null {
  if (commit.removedCount > 0 && !commit.insertedText) {
    return {
      id: `commit-${commit.id}`,
      label: "已回退",
      detail: `撤回 ${commit.removedCount} 个字符`,
      tone: "neutral"
    };
  }

  const insertedCount = [...commit.insertedText].length;
  const shouldHighlight = commit.hasError || commit.includesNewline || insertedCount > 1;

  if (!shouldHighlight) {
    return null;
  }

  return {
    id: `commit-${commit.id}`,
    label: commit.hasError ? "录入存在偏差" : "已提交",
    detail: `${insertedCount || Math.max(commit.advancedBy, 0)} 字${commit.includesNewline ? " · 含换段" : ""}${commit.hasError ? " · 请继续修正" : ""}`,
    tone: commit.hasError ? "warning" : "neutral"
  };
}

function renderChar(char: string, isCurrent: boolean) {
  if (char === " ") {
    return isCurrent ? "·" : " ";
  }

  return char;
}

export function TypingView({
  inputRef,
  composingText,
  targetParagraphs,
  targetText,
  typedText,
  activeParagraphIndex,
  currentExpectedChar,
  hasStarted,
  isPaused,
  isComposing,
  countdown,
  onFocus,
  onInput,
  onCompositionStart,
  onCompositionUpdate,
  onCompositionEnd,
  lastCommitEvent,
  lastParagraphFeedback
}: TypingViewProps) {
  const fontScale = useSettingsStore((state) => state.fontScale);
  const lineHeight = useSettingsStore((state) => state.lineHeight);
  const highlightMode = useSettingsStore((state) => state.highlightMode);
  const focusMode = useSettingsStore((state) => state.focusMode);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const feedbackTimeoutRef = useRef<number | null>(null);
  const [hasProxyFocus, setHasProxyFocus] = useState(false);
  const [feedbackStrip, setFeedbackStrip] = useState<FeedbackStrip | null>(null);

  const paragraphs = useMemo(() => {
    const typedChars = [...typedText];
    const totalChars = [...targetText];

    return targetParagraphs.map((paragraph) => {
      const offset = paragraph.start;
      const chars = [...paragraph.text].map((char, index) => {
        const absoluteIndex = offset + index;
        const typedChar = typedChars[absoluteIndex];
        const isCurrent = absoluteIndex === typedChars.length && typedChars.length < totalChars.length;
        const status =
          absoluteIndex < typedChars.length ? (typedChar === char ? "correct" : "incorrect") : "pending";

        return {
          char,
          absoluteIndex,
          status,
          isCurrent
        };
      });

      return {
        ...paragraph,
        chars
      };
    });
  }, [targetParagraphs, targetText, typedText]);

  const showFeedback = (next: FeedbackStrip, duration = 1600) => {
    setFeedbackStrip(next);

    if (feedbackTimeoutRef.current) {
      window.clearTimeout(feedbackTimeoutRef.current);
    }

    feedbackTimeoutRef.current = window.setTimeout(() => {
      setFeedbackStrip((current) => (current?.id === next.id ? null : current));
    }, duration);
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const current =
      container.querySelector("[data-current-char='true']") ??
      container.querySelector("[data-active-paragraph='true']");

    if (!(current instanceof HTMLElement)) {
      return;
    }

    window.requestAnimationFrame(() => {
      const containerRect = container.getBoundingClientRect();
      const currentRect = current.getBoundingClientRect();
      const top = currentRect.top - containerRect.top + container.scrollTop;
      const bottom = currentRect.bottom - containerRect.top + container.scrollTop;
      const comfortZone = Math.max(container.clientHeight * 0.28, 88);

      if (top < container.scrollTop + comfortZone) {
        container.scrollTo({
          top: Math.max(top - comfortZone, 0),
          behavior: hasStarted ? "smooth" : "auto"
        });
        return;
      }

      if (bottom > container.scrollTop + container.clientHeight - comfortZone) {
        container.scrollTo({
          top: Math.max(bottom - container.clientHeight + comfortZone, 0),
          behavior: "smooth"
        });
      }
    });
  }, [activeParagraphIndex, hasStarted, typedText]);

  useEffect(() => {
    const textarea = inputRef.current;
    if (!textarea) {
      return undefined;
    }

    const handleInputEvent = (event: Event) => {
      onInput((event.target as HTMLTextAreaElement).value);
    };

    const handleCompositionStartEvent = () => {
      onCompositionStart();
    };

    const handleCompositionUpdateEvent = (event: CompositionEvent) => {
      onCompositionUpdate((event.target as HTMLTextAreaElement).value);
    };

    const handleCompositionEndEvent = (event: CompositionEvent) => {
      onCompositionEnd((event.target as HTMLTextAreaElement).value);
    };

    textarea.addEventListener("input", handleInputEvent);
    textarea.addEventListener("compositionstart", handleCompositionStartEvent);
    textarea.addEventListener("compositionupdate", handleCompositionUpdateEvent);
    textarea.addEventListener("compositionend", handleCompositionEndEvent);

    return () => {
      textarea.removeEventListener("input", handleInputEvent);
      textarea.removeEventListener("compositionstart", handleCompositionStartEvent);
      textarea.removeEventListener("compositionupdate", handleCompositionUpdateEvent);
      textarea.removeEventListener("compositionend", handleCompositionEndEvent);
    };
  }, [inputRef, onCompositionEnd, onCompositionStart, onCompositionUpdate, onInput]);

  useEffect(() => {
    if (!lastCommitEvent) {
      return;
    }

    const nextFeedback = createCommitFeedback(lastCommitEvent);
    if (!nextFeedback) {
      return;
    }

    showFeedback(nextFeedback, lastCommitEvent.hasError ? 1400 : 700);
  }, [lastCommitEvent]);

  useEffect(() => {
    if (!lastParagraphFeedback) {
      return;
    }

    showFeedback(
      {
        id: `paragraph-${lastParagraphFeedback.paragraphIndex}`,
        label: `第 ${lastParagraphFeedback.paragraphIndex + 1} 段完成`,
        detail: `准确率 ${lastParagraphFeedback.accuracy.toFixed(1)}% · 错误 ${lastParagraphFeedback.mistakeCount}`,
        tone: lastParagraphFeedback.mistakeCount > 0 ? "warning" : "success"
      },
      2200
    );
  }, [lastParagraphFeedback]);

  useEffect(
    () => () => {
      if (feedbackTimeoutRef.current) {
        window.clearTimeout(feedbackTimeoutRef.current);
      }
    },
    []
  );

  return (
    <section className="surface relative min-w-0 max-w-full overflow-hidden">
      <textarea
        ref={inputRef}
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
        onFocus={() => setHasProxyFocus(true)}
        onBlur={() => setHasProxyFocus(false)}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="文章打字输入"
        className="pointer-events-none fixed left-[-200vw] top-0 h-px w-px opacity-0"
      />

      <div className="border-b border-border/60 bg-panelStrong px-4 py-4 md:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 rounded-full border border-border/70 bg-bg px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-text">
            <span
              className={cn(
                "h-2.5 w-2.5 rounded-full bg-text/30 transition",
                hasProxyFocus && "bg-text/75 shadow-[0_0_0_4px_rgba(127,127,127,0.12)]",
                isComposing && "animate-pulse bg-text"
              )}
            />
            <span>{isComposing ? "输入法组合中" : hasProxyFocus ? "输入已连接" : "点击正文开始输入"}</span>
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 text-sm">
            <div className="flow-wrap-safe min-w-0 max-w-full rounded-full border border-border/70 bg-bg px-3 py-2 font-medium text-text">
              {currentExpectedChar ? `下一字符：${describeVisibleCharacter(currentExpectedChar)}` : "当前段已输入完成"}
            </div>
            {isComposing && composingText ? (
              <div className="flow-wrap-safe min-w-0 max-w-full rounded-full border border-border/70 bg-bg px-3 py-2 text-textMuted">
                暂存：{composingText}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="relative min-h-[41px] border-b border-border/60">
        <AnimatePresence initial={false}>
          {feedbackStrip ? (
            <motion.div
              key={feedbackStrip.id}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.10 }}
              aria-live="polite"
              className={cn(
                "absolute inset-x-0 top-0 border-b border-border/60 px-4 py-3 text-[13px] md:px-5",
                feedbackStrip.tone === "warning" && "bg-text/[0.09]",
                feedbackStrip.tone === "success" && "bg-text/[0.06]",
                feedbackStrip.tone === "neutral" && "bg-text/[0.04]"
              )}
            >
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="flow-wrap-safe font-medium text-text">{feedbackStrip.label}</span>
                <span className="flow-wrap-safe text-textMuted">{feedbackStrip.detail}</span>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div
        ref={scrollContainerRef}
        className="x-contain-safe relative max-h-[72vh] overflow-y-auto px-3 py-6 md:px-5 md:py-8"
        onClick={onFocus}
      >
        <div
          className="x-contain-safe relative min-h-[60vh] cursor-text"
          style={{ fontSize: `${fontScale * 1.25}rem`, lineHeight }}
        >
          <div className="pre-wrap-safe relative z-10 grid gap-8 text-[0.98em]">
            {paragraphs.map((paragraph) => {
              const isActive = paragraph.index === activeParagraphIndex;

              return (
                <motion.p
                  key={`${paragraph.index}-${paragraph.start}`}
                  layout
                  data-active-paragraph={isActive ? "true" : undefined}
                  className={cn(
                    "pre-wrap-safe scroll-mt-24 rounded-[16px] px-3 py-3 transition",
                    !isActive && !focusMode && "opacity-45",
                    isActive && "bg-text/[0.06] shadow-[inset_0_0_0_1px_rgba(127,127,127,0.18)] opacity-100",
                    highlightMode === "paragraph" && !isActive && !focusMode && "opacity-30",
                    highlightMode === "paragraph" && isActive && "bg-text/[0.08] opacity-100"
                  )}
                >
                  {paragraph.chars.map((item) => (
                    <span
                      key={`${paragraph.index}-${item.absoluteIndex}`}
                      data-current-char={item.isCurrent ? "true" : undefined}
                      className={cn(
                        "rounded-md transition-colors",
                        item.status === "correct" && "text-text",
                        item.status === "incorrect" && "bg-error/[0.18] text-error line-through decoration-error/60",
                        item.status === "pending" && "text-text/26",
                        item.isCurrent && "border border-text/35 bg-text/[0.12] px-[0.06em] text-text shadow-[0_0_0_4px_rgba(127,127,127,0.08)]"
                      )}
                    >
                      {renderChar(item.char, item.isCurrent)}
                    </span>
                  ))}
                </motion.p>
              );
            })}
          </div>

          {!hasStarted && countdown === null ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 pt-8 text-sm text-textMuted">
              点击正文开始输入。输入代理已移到离屏位置，中文输入按最终上屏字符统计。
            </div>
          ) : null}

          {isPaused ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-bg/72">
              <div className="border-b border-border/80 px-4 py-2 text-sm text-textMuted">
                已暂停，按 <span className="font-semibold text-text">Esc</span> 或点击继续恢复。
              </div>
            </div>
          ) : null}

          {countdown !== null ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-bg/72">
              <div className="text-center">
                <div className="text-sm uppercase tracking-[0.24em] text-textMuted">Test Starts In</div>
                <div className="mt-3 text-7xl font-semibold tracking-tight text-text">{countdown || "Go"}</div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
