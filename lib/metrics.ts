import { clamp } from "@/lib/utils";
import { splitIntoParagraphs } from "@/lib/article-parser";
import type { ErrorHeatmapEntry, ParagraphStats, TypingMetrics } from "@/types";

export function calculateMetrics(input: {
  targetText: string;
  typedText: string;
  elapsedMs: number;
  mistakeCount: number;
}): TypingMetrics {
  const targetChars = [...input.targetText];
  const typedChars = [...input.typedText];

  let correctChars = 0;
  let activeErrors = 0;

  typedChars.forEach((char, index) => {
    if (char === targetChars[index]) {
      correctChars += 1;
    } else {
      activeErrors += 1;
    }
  });

  const minutes = Math.max(input.elapsedMs / 60000, 1 / 60000);
  const cpm = Math.round(correctChars / minutes);
  const wpm = Number((correctChars / 5 / minutes).toFixed(1));
  const denominator = Math.max(correctChars + input.mistakeCount, 1);
  const accuracy = clamp((correctChars / denominator) * 100, 0, 100);

  return {
    elapsedMs: input.elapsedMs,
    cpm,
    wpm,
    accuracy,
    progress: clamp(typedChars.length / Math.max(targetChars.length, 1), 0, 1),
    correctChars,
    typedChars: typedChars.length,
    activeErrors,
    mistakeCount: input.mistakeCount,
    remainingChars: Math.max(targetChars.length - typedChars.length, 0)
  };
}

export function buildErrorHeatmap(targetText: string, typedText: string): ErrorHeatmapEntry[] {
  const tally = new Map<string, number>();
  const targetChars = [...targetText];
  const typedChars = [...typedText];

  typedChars.forEach((actual, index) => {
    const target = targetChars[index];
    if (target && target !== actual) {
      const key = `${target}__${actual}`;
      tally.set(key, (tally.get(key) ?? 0) + 1);
    }
  });

  return [...tally.entries()]
    .map(([key, count]) => {
      const [target, actual] = key.split("__");
      return { target, actual, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

export function buildParagraphStats(targetText: string, typedText: string, elapsedMs: number): ParagraphStats[] {
  const paragraphs = splitIntoParagraphs(targetText);
  const typedChars = [...typedText];

  if (paragraphs.length === 0) {
    return [];
  }

  return paragraphs.map((paragraph) => {
    const expectedChars = [...paragraph.text];
    const actualChars = typedChars.slice(paragraph.start, paragraph.end);
    let correctChars = 0;
    let mistakes = 0;

    actualChars.forEach((char, index) => {
      if (char === expectedChars[index]) {
        correctChars += 1;
      } else {
        mistakes += 1;
      }
    });

    const accuracy = clamp((correctChars / Math.max(correctChars + mistakes, 1)) * 100, 0, 100);

    return {
      paragraphIndex: paragraph.index,
      correctChars,
      mistakeCount: mistakes,
      accuracy,
      elapsedMs: Math.round(elapsedMs / paragraphs.length)
    };
  });
}
