import type { ParagraphMeta } from "@/types";

export interface MutationResult {
  nextText: string;
  mistakeDelta: number;
  insertedText: string;
  removedCount: number;
  hasError: boolean;
  includesNewline: boolean;
  advancedBy: number;
}

export function applyTextMutation(previousText: string, nextValue: string, targetText: string): MutationResult {
  const previousChars = [...previousText];
  const targetChars = [...targetText];
  const nextChars = [...nextValue].slice(0, targetChars.length);

  let prefix = 0;
  while (
    prefix < previousChars.length &&
    prefix < nextChars.length &&
    previousChars[prefix] === nextChars[prefix]
  ) {
    prefix += 1;
  }

  let previousSuffix = previousChars.length;
  let nextSuffix = nextChars.length;

  while (
    previousSuffix > prefix &&
    nextSuffix > prefix &&
    previousChars[previousSuffix - 1] === nextChars[nextSuffix - 1]
  ) {
    previousSuffix -= 1;
    nextSuffix -= 1;
  }

  let mistakeDelta = 0;
  let hasError = false;

  for (let index = prefix; index < nextSuffix; index += 1) {
    if (nextChars[index] !== targetChars[index]) {
      mistakeDelta += 1;
      hasError = true;
    }
  }

  const insertedText = nextChars.slice(prefix, nextSuffix).join("");
  const removedCount = previousSuffix - prefix;

  return {
    nextText: nextChars.join(""),
    mistakeDelta,
    insertedText,
    removedCount,
    hasError,
    includesNewline: insertedText.includes("\n"),
    advancedBy: nextChars.length - previousChars.length
  };
}

export function getCurrentExpectedChar(targetText: string, typedText: string) {
  return [...targetText][[...typedText].length] ?? null;
}

export function getParagraphIndexByOffset(paragraphs: ParagraphMeta[], offset: number) {
  const found = paragraphs.find((paragraph) => offset <= paragraph.end);
  return found?.index ?? Math.max(paragraphs.length - 1, 0);
}

export function describeVisibleCharacter(char: string) {
  if (char === " ") {
    return "空格";
  }

  if (char === "\n") {
    return "换行";
  }

  return char;
}
