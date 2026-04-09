"use client";

import { useEffect, useRef } from "react";

import { clamp } from "@/lib/utils";
import type { ParagraphStats, TypingCommitEvent } from "@/types";

interface UseTypingAudioOptions {
  enabled: boolean;
  volume: number;
  hasStarted: boolean;
  isPaused: boolean;
  lastCommitEvent: TypingCommitEvent | null;
  lastParagraphFeedback: ParagraphStats | null;
  isComposing: boolean;
  compositionUpdateCount: number;
}

type AudioWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
  };

function createAudioContext() {
  if (typeof window === "undefined") {
    return null;
  }

  const audioWindow = window as AudioWindow;
  const Context = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;

  return Context ? new Context() : null;
}

function playTone(
  context: AudioContext,
  input: {
    frequency: number;
    duration: number;
    volume: number;
    offset?: number;
  }
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const startAt = context.currentTime + (input.offset ?? 0);
  const peak = clamp(input.volume, 0.0001, 0.38);

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(input.frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + input.duration);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + input.duration + 0.02);
}

export function useTypingAudio({
  enabled,
  volume,
  hasStarted,
  isPaused,
  lastCommitEvent,
  lastParagraphFeedback,
  isComposing,
  compositionUpdateCount
}: UseTypingAudioOptions) {
  const contextRef = useRef<AudioContext | null>(null);
  const lastCommitIdRef = useRef<number | null>(null);
  const lastParagraphIndexRef = useRef<number | null>(null);

  const ensureContext = () => {
    const current = contextRef.current;

    if (current && current.state !== "closed") {
      return current;
    }

    const next = createAudioContext();
    contextRef.current = next;
    return next;
  };

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const context = ensureContext();
    if (context?.state === "suspended") {
      void context.resume();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !hasStarted || isPaused || !lastCommitEvent) {
      return;
    }

    if (lastCommitIdRef.current === lastCommitEvent.id) {
      return;
    }

    lastCommitIdRef.current = lastCommitEvent.id;

    const context = ensureContext();
    if (!context) {
      return;
    }

    if (context.state === "suspended") {
      void context.resume();
    }

    const master = clamp(volume, 0, 1);
    if (master <= 0) {
      return;
    }

    if (lastCommitEvent.removedCount > 0 && !lastCommitEvent.insertedText) {
      playTone(context, {
        frequency: 520,
        duration: 0.018,
        volume: 0.022 + master * 0.024
      });
      return;
    }

    playTone(context, {
      frequency: lastCommitEvent.hasError ? 820 : 1360,
      duration: 0.028,
      volume: 0.026 + master * (lastCommitEvent.hasError ? 0.036 : 0.03)
    });
  }, [enabled, hasStarted, isPaused, lastCommitEvent, volume]);

  useEffect(() => {
    if (!enabled || !hasStarted || isPaused || !isComposing || compositionUpdateCount === 0) {
      return;
    }

    const context = ensureContext();
    if (!context) {
      return;
    }

    if (context.state === "suspended") {
      void context.resume();
    }

    const master = clamp(volume, 0, 1);
    if (master <= 0) {
      return;
    }

    playTone(context, {
      frequency: 1100,
      duration: 0.022,
      volume: 0.018 + master * 0.020
    });
  }, [compositionUpdateCount, enabled, hasStarted, isComposing, isPaused, volume]);

  useEffect(() => {
    if (!enabled || !hasStarted || isPaused || !lastParagraphFeedback) {
      return;
    }

    if (lastParagraphIndexRef.current === lastParagraphFeedback.paragraphIndex) {
      return;
    }

    lastParagraphIndexRef.current = lastParagraphFeedback.paragraphIndex;

    const context = ensureContext();
    if (!context) {
      return;
    }

    if (context.state === "suspended") {
      void context.resume();
    }

    const master = clamp(volume, 0, 1);
    if (master <= 0) {
      return;
    }

    playTone(context, {
      frequency: 640,
      duration: 0.045,
      volume: 0.028 + master * 0.032
    });
    playTone(context, {
      frequency: 940,
      duration: 0.055,
      volume: 0.024 + master * 0.028,
      offset: 0.04
    });
  }, [enabled, hasStarted, isPaused, lastParagraphFeedback, volume]);

  useEffect(
    () => () => {
      const context = contextRef.current;
      contextRef.current = null;

      if (context && context.state !== "closed") {
        void context.close();
      }
    },
    []
  );
}
