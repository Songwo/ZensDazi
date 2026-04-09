import { clamp, normalizeContent } from "@/lib/utils";
import type { Article, ArticleLengthBucket, ParagraphMeta } from "@/types";

const CJK_RE = /[\u3400-\u9fff]/g;
const LATIN_TOKEN_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

export function splitIntoParagraphs(content: string): ParagraphMeta[] {
  const normalized = normalizeContent(content);
  const parts = normalized.split(/\n{2,}/).filter(Boolean);

  let cursor = 0;

  return parts.map((text, index) => {
    const start = cursor;
    const end = start + text.length;
    cursor = end + 2;

    return {
      index,
      text,
      start,
      end,
      length: text.length
    };
  });
}

export function countMixedUnits(content: string) {
  const normalized = normalizeContent(content);
  const cjkCount = normalized.match(CJK_RE)?.length ?? 0;
  const latinWords = normalized.match(LATIN_TOKEN_RE)?.length ?? 0;
  const nonWhitespaceChars = normalized.replace(/\s/g, "").length;

  return {
    cjkCount,
    latinWords,
    nonWhitespaceChars,
    unitCount: cjkCount + latinWords
  };
}

export function estimateMinutes(content: string) {
  const { cjkCount, latinWords, nonWhitespaceChars } = countMixedUnits(content);
  const charDrivenMinutes = nonWhitespaceChars / 260;
  const mixedMinutes = cjkCount / 220 + latinWords / 45;
  return clamp(Math.ceil(Math.max(charDrivenMinutes, mixedMinutes, 0.6)), 1, 30);
}

export function getLengthBucket(wordCount: number): ArticleLengthBucket {
  if (wordCount < 180) {
    return "短文";
  }

  if (wordCount < 420) {
    return "中篇";
  }

  return "长文";
}

export function enrichArticle(article: Article): Article {
  const normalizedContent = normalizeContent(article.content);
  const { unitCount } = countMixedUnits(normalizedContent);
  const estimatedMinutes = estimateMinutes(normalizedContent);

  return {
    ...article,
    content: normalizedContent,
    wordCount: article.wordCount || unitCount,
    estimatedMinutes: article.estimatedMinutes || estimatedMinutes
  };
}
