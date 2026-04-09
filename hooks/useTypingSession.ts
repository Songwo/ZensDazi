"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { splitIntoParagraphs } from "@/lib/article-parser";
import { buildErrorHeatmap, buildParagraphStats, calculateMetrics } from "@/lib/metrics";
import { clearActiveSession, loadActiveSession, saveActiveSession } from "@/lib/persistence";
import { applyTextMutation, getCurrentExpectedChar, getParagraphIndexByOffset } from "@/lib/typing-engine";
import type {
  Article,
  ParagraphStats,
  SessionCompletePayload,
  TestPreset,
  TypingCommitEvent,
  TypingMode
} from "@/types";

interface UseTypingSessionOptions {
  article: Article;
  mode: TypingMode;
  onComplete: (payload: SessionCompletePayload) => void;
}

export function useTypingSession({ article, mode, onComplete }: UseTypingSessionOptions) {
  const paragraphs = useMemo(() => splitIntoParagraphs(article.content), [article.content]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const completedParagraphsRef = useRef<Set<number>>(new Set());
  const finalisedRef = useRef(false);
  const lastProcessedValueRef = useRef("");
  const typedTextRef = useRef("");
  const hasStartedRef = useRef(false);
  const isComposingRef = useRef(false);

  const [segmentMode, setSegmentModeState] = useState<"full" | "paragraph">("full");
  const [paragraphIndex, setParagraphIndexState] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [preset, setPreset] = useState<TestPreset>("article");
  const [typedText, setTypedText] = useState("");
  const [inputValue, setInputValue] = useState("");
  const [mistakeCount, setMistakeCount] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [elapsedSeedMs, setElapsedSeedMs] = useState(0);
  const [timerAnchorMs, setTimerAnchorMs] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [startedAt, setStartedAt] = useState("");
  const [restoreCandidate, setRestoreCandidate] = useState<ReturnType<typeof loadActiveSession>>(null);
  const [lastParagraphFeedback, setLastParagraphFeedback] = useState<ParagraphStats | null>(null);
  const [lastCommitEvent, setLastCommitEvent] = useState<TypingCommitEvent | null>(null);
  const [compositionUpdateCount, setCompositionUpdateCount] = useState(0);

  const targetText = useMemo(() => {
    if (segmentMode === "full") {
      return article.content;
    }

    return paragraphs[paragraphIndex]?.text ?? "";
  }, [article.content, paragraphIndex, paragraphs, segmentMode]);

  const targetParagraphs = useMemo(() => {
    if (segmentMode === "full") {
      return paragraphs;
    }

    const paragraph = paragraphs[paragraphIndex];
    return paragraph ? [{ ...paragraph, start: 0, end: paragraph.length }] : [];
  }, [paragraphIndex, paragraphs, segmentMode]);

  const elapsedMs = useMemo(() => {
    if (!hasStarted) {
      return elapsedSeedMs;
    }

    if (isPaused || timerAnchorMs === null) {
      return elapsedSeedMs;
    }

    return elapsedSeedMs + (Date.now() - timerAnchorMs) + tick * 0;
  }, [elapsedSeedMs, hasStarted, isPaused, tick, timerAnchorMs]);

  const metrics = useMemo(
    () =>
      calculateMetrics({
        targetText,
        typedText,
        elapsedMs,
        mistakeCount
      }),
    [elapsedMs, mistakeCount, targetText, typedText]
  );

  const currentExpectedChar = useMemo(() => getCurrentExpectedChar(targetText, typedText), [targetText, typedText]);
  const composingText = useMemo(() => {
    if (!isComposing) {
      return "";
    }

    const inputChars = [...inputValue];
    const typedChars = [...typedText];

    if (inputChars.length <= typedChars.length) {
      return "";
    }

    return inputChars.slice(typedChars.length).join("");
  }, [inputValue, isComposing, typedText]);

  const activeParagraphIndex = useMemo(() => {
    if (segmentMode === "paragraph") {
      return paragraphIndex;
    }

    if (!paragraphs.length) {
      return 0;
    }

    const driven = getParagraphIndexByOffset(paragraphs, typedText.length);
    return autoAdvance ? driven : paragraphIndex;
  }, [autoAdvance, paragraphIndex, paragraphs, segmentMode, typedText.length]);

  const remainingMs = useMemo(() => {
    if (typeof preset !== "number") {
      return null;
    }

    return Math.max(preset * 1000 - elapsedMs, 0);
  }, [elapsedMs, preset]);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const seedCompletedParagraphs = useCallback(
    (nextTypedText: string, nextSegmentMode: "full" | "paragraph" = segmentMode) => {
      if (nextSegmentMode !== "full") {
        completedParagraphsRef.current = new Set();
        return;
      }

      completedParagraphsRef.current = new Set(
        paragraphs.filter((paragraph) => nextTypedText.length >= paragraph.end).map((paragraph) => paragraph.index)
      );
    },
    [paragraphs, segmentMode]
  );

  const syncTextareaValue = useCallback((value: string) => {
    if (inputRef.current && inputRef.current.value !== value) {
      inputRef.current.value = value;
    }
  }, []);

  const setTypedTextSafe = useCallback((value: string) => {
    typedTextRef.current = value;
    setTypedText(value);
  }, []);

  const softReset = useCallback(() => {
    finalisedRef.current = false;
    completedParagraphsRef.current = new Set();
    lastProcessedValueRef.current = "";
    typedTextRef.current = "";
    hasStartedRef.current = false;
    isComposingRef.current = false;
    setTypedTextSafe("");
    setInputValue("");
    syncTextareaValue("");
    setMistakeCount(0);
    setHasStarted(false);
    setIsPaused(false);
    setIsComposing(false);
    setCountdown(null);
    setElapsedSeedMs(0);
    setTimerAnchorMs(null);
    setStartedAt("");
    setLastParagraphFeedback(null);
    setLastCommitEvent(null);
    clearActiveSession();
  }, [setTypedTextSafe, syncTextareaValue]);

  const markStarted = useCallback(() => {
    if (hasStartedRef.current) {
      return;
    }

    hasStartedRef.current = true;
    setHasStarted(true);
    setStartedAt(new Date().toISOString());
    setTimerAnchorMs(Date.now());
  }, []);

  const finishSession = useCallback(
    (completed: boolean) => {
      if (finalisedRef.current) {
        return;
      }

      finalisedRef.current = true;
      const finishedAt = new Date().toISOString();
      const finalMetrics = calculateMetrics({
        targetText,
        typedText,
        elapsedMs,
        mistakeCount
      });

      onComplete({
        typedText,
        targetText,
        startedAt: startedAt || finishedAt,
        finishedAt,
        metrics: finalMetrics,
        paragraphStats: buildParagraphStats(targetText, typedText, elapsedMs),
        errorHeatmap: buildErrorHeatmap(targetText, typedText),
        segmentMode,
        paragraphIndex,
        preset,
        completed
      });

      setElapsedSeedMs(elapsedMs);
      setTimerAnchorMs(null);
      setIsPaused(true);
      clearActiveSession();
    },
    [elapsedMs, mistakeCount, onComplete, paragraphIndex, preset, segmentMode, startedAt, targetText, typedText]
  );

  const applyConfig = useCallback(
    (next: { segmentMode?: "full" | "paragraph"; paragraphIndex?: number; preset?: TestPreset }) => {
      softReset();
      if (typeof next.paragraphIndex === "number") {
        setParagraphIndexState(next.paragraphIndex);
      }

      if (next.segmentMode) {
        setSegmentModeState(next.segmentMode);
      }

      if (next.preset) {
        setPreset(next.preset);
      }
    },
    [softReset]
  );

  const beginTest = useCallback(
    (nextPreset: TestPreset, nextParagraphIndex = paragraphIndex) => {
      applyConfig({
        segmentMode: nextPreset === "paragraph" ? "paragraph" : "full",
        paragraphIndex: nextParagraphIndex,
        preset: nextPreset
      });
      setCountdown(3);
    },
    [applyConfig, paragraphIndex]
  );

  const handleRawValue = useCallback(
    (rawValue: string, forceProcess = false) => {
      setInputValue(rawValue);

      if (isPaused || countdown !== null || finalisedRef.current) {
        return;
      }

      if (mode === "test" && !hasStartedRef.current) {
        return;
      }

      if (rawValue === lastProcessedValueRef.current) {
        return;
      }

      if (isComposingRef.current && !forceProcess) {
        return;
      }

      if (mode === "practice" && rawValue.length > 0) {
        markStarted();
      }

      const previousText = typedTextRef.current;
      const result = applyTextMutation(previousText, rawValue, targetText);

      if (result.mistakeDelta > 0) {
        setMistakeCount((current) => current + result.mistakeDelta);
      }

      lastProcessedValueRef.current = result.nextText;
      setTypedTextSafe(result.nextText);
      setInputValue(result.nextText);
      syncTextareaValue(result.nextText);

      if (result.nextText !== previousText) {
        const eventTime = Date.now();

        setLastCommitEvent({
          id: eventTime + Math.max(result.nextText.length, 1),
          insertedText: result.insertedText,
          removedCount: result.removedCount,
          mistakeDelta: result.mistakeDelta,
          hasError: result.hasError,
          includesNewline: result.includesNewline,
          advancedBy: result.advancedBy,
          at: eventTime
        });
      }
    },
    [countdown, isPaused, markStarted, mode, setTypedTextSafe, syncTextareaValue, targetText]
  );

  const restart = useCallback(() => {
    softReset();
  }, [softReset]);

  const togglePause = useCallback(() => {
    if (!hasStarted || finalisedRef.current) {
      return;
    }

    if (isPaused) {
      setIsPaused(false);
      setTimerAnchorMs(Date.now());
      focusInput();
      return;
    }

    setElapsedSeedMs(elapsedMs);
    setTimerAnchorMs(null);
    setIsPaused(true);
  }, [elapsedMs, focusInput, hasStarted, isPaused]);

  const restoreProgress = useCallback(() => {
    if (!restoreCandidate) {
      return;
    }

    setSegmentModeState(restoreCandidate.segmentMode);
    setParagraphIndexState(restoreCandidate.paragraphIndex);
    setAutoAdvance(restoreCandidate.autoAdvance);
    setPreset(restoreCandidate.testPreset);
    setTypedTextSafe(restoreCandidate.typedText);
    setInputValue(restoreCandidate.typedText);
    syncTextareaValue(restoreCandidate.typedText);
    lastProcessedValueRef.current = restoreCandidate.typedText;
    seedCompletedParagraphs(restoreCandidate.typedText, restoreCandidate.segmentMode);
    setMistakeCount(restoreCandidate.mistakeCount);
    setElapsedSeedMs(restoreCandidate.elapsedMs);
    hasStartedRef.current = true;
    setHasStarted(true);
    setIsPaused(true);
    setStartedAt(restoreCandidate.createdAt);
    setTimerAnchorMs(null);
    setRestoreCandidate(null);
  }, [restoreCandidate, seedCompletedParagraphs, setTypedTextSafe, syncTextareaValue]);

  const discardRestore = useCallback(() => {
    clearActiveSession();
    setRestoreCandidate(null);
  }, []);

  useEffect(() => {
    const stored = loadActiveSession();
    if (stored && stored.articleId === article.id && stored.mode === mode) {
      setRestoreCandidate(stored);
    } else {
      setRestoreCandidate(null);
    }
  }, [article.id, mode]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
    }, 250);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (countdown === null) {
      return undefined;
    }

    if (countdown === 0) {
      setCountdown(null);
      hasStartedRef.current = true;
      setHasStarted(true);
      setStartedAt(new Date().toISOString());
      setTimerAnchorMs(Date.now());
      window.setTimeout(() => focusInput(), 50);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setCountdown((value) => (value === null ? null : value - 1));
    }, 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [countdown, focusInput]);

  useEffect(() => {
    if (!hasStarted || finalisedRef.current) {
      return;
    }

    saveActiveSession({
      articleId: article.id,
      mode,
      typedText,
      elapsedMs,
      mistakeCount,
      paragraphIndex,
      segmentMode,
      autoAdvance,
      testPreset: preset,
      createdAt: startedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }, [
    article.id,
    autoAdvance,
    elapsedMs,
    hasStarted,
    mistakeCount,
    mode,
    paragraphIndex,
    preset,
    segmentMode,
    startedAt,
    typedText
  ]);

  useEffect(() => {
    if (typedText.length >= targetText.length && targetText.length > 0 && !finalisedRef.current) {
      finishSession(true);
    }
  }, [finishSession, targetText.length, typedText.length]);

  useEffect(() => {
    if (typeof preset === "number" && elapsedMs >= preset * 1000 && !finalisedRef.current) {
      finishSession(false);
    }
  }, [elapsedMs, finishSession, preset]);

  useEffect(() => {
    if (segmentMode !== "full") {
      return;
    }

    paragraphs.forEach((paragraph) => {
      if (typedText.length >= paragraph.end && !completedParagraphsRef.current.has(paragraph.index)) {
        completedParagraphsRef.current.add(paragraph.index);
        const paragraphText = paragraph.text;
        const typedSlice = typedText.slice(paragraph.start, paragraph.end);
        const paragraphMetrics = calculateMetrics({
          targetText: paragraphText,
          typedText: typedSlice,
          elapsedMs: Math.max(elapsedMs / Math.max(paragraphs.length, 1), 1),
          mistakeCount: 0
        });

        setLastParagraphFeedback({
          paragraphIndex: paragraph.index,
          correctChars: paragraphMetrics.correctChars,
          mistakeCount: paragraphMetrics.activeErrors,
          accuracy: paragraphMetrics.accuracy,
          elapsedMs: Math.round(elapsedMs / Math.max(paragraphs.length, 1))
        });

        if (autoAdvance && paragraph.index < paragraphs.length - 1) {
          setParagraphIndexState(paragraph.index + 1);
        }
      }
    });
  }, [autoAdvance, elapsedMs, paragraphs, segmentMode, typedText]);

  useEffect(() => {
    if (!inputRef.current) {
      return;
    }

    try {
      const length = inputRef.current.value.length;
      inputRef.current.setSelectionRange(length, length);
    } catch {
      return;
    }
  }, [inputValue, typedText]);

  return {
    inputRef,
    inputValue,
    typedText,
    metrics,
    segmentMode,
    paragraphIndex,
    activeParagraphIndex,
    autoAdvance,
    preset,
    hasStarted,
    isPaused,
    isComposing,
    countdown,
    remainingMs,
    targetText,
    targetParagraphs,
    currentExpectedChar,
    composingText,
    restoreCandidate,
    lastParagraphFeedback,
    lastCommitEvent,
    setSegmentMode: (value: "full" | "paragraph") => applyConfig({ segmentMode: value }),
    setParagraphIndex: (value: number) => applyConfig({ paragraphIndex: value }),
    setAutoAdvance,
    setPreset,
    beginTest,
    focusInput,
    restart,
    togglePause,
    handleTextChange: handleRawValue,
    handleCompositionStart: () => {
      isComposingRef.current = true;
      setIsComposing(true);
      if (mode === "practice") {
        markStarted();
      }
    },
    handleCompositionUpdate: (value: string) => {
      setInputValue(value);
      setCompositionUpdateCount((n) => n + 1);
      if (mode === "practice" && value.length > 0) {
        markStarted();
      }
    },
    handleCompositionEnd: (value: string) => {
      isComposingRef.current = false;
      setIsComposing(false);
      handleRawValue(value, true);

      window.setTimeout(() => {
        const latestValue = inputRef.current?.value ?? value;
        handleRawValue(latestValue, true);
      }, 0);
    },
    compositionUpdateCount,
    restoreProgress,
    discardRestore
  };
}
