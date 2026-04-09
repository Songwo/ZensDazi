import "dotenv/config";

import { PrismaClient } from "@prisma/client";

import articlesJson from "../data/articles.json";
import type { Article } from "../types";

const prisma = new PrismaClient();

function normalizeContent(value: string) {
  return value.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ");
}

function countMixedUnits(content: string) {
  const normalized = normalizeContent(content);
  const cjkCount = normalized.match(/[\u3400-\u9fff]/g)?.length ?? 0;
  const latinWords = normalized.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g)?.length ?? 0;
  const nonWhitespaceChars = normalized.replace(/\s/g, "").length;

  return {
    normalized,
    unitCount: cjkCount + latinWords,
    estimatedMinutes: Math.max(
      1,
      Math.ceil(Math.max(nonWhitespaceChars / 260, cjkCount / 220 + latinWords / 45, 0.6))
    )
  };
}

function enrichArticle(article: Article): Article {
  const { normalized, unitCount, estimatedMinutes } = countMixedUnits(article.content);

  return {
    ...article,
    content: normalized,
    wordCount: article.wordCount || unitCount,
    estimatedMinutes: article.estimatedMinutes || estimatedMinutes
  };
}

async function main() {
  const articles = (articlesJson as Article[]).map(enrichArticle);

  for (const article of articles) {
    await prisma.articleRecord.upsert({
      where: { id: article.id },
      update: {
        title: article.title,
        content: article.content,
        language: article.language,
        category: article.category,
        difficulty: article.difficulty,
        source: article.source,
        author: article.author,
        description: article.description,
        wordCount: article.wordCount,
        estimatedMinutes: article.estimatedMinutes,
        createdAt: new Date(article.createdAt),
        tags: article.tags?.join(",") ?? null,
        isBuiltIn: true
      },
      create: {
        id: article.id,
        title: article.title,
        content: article.content,
        language: article.language,
        category: article.category,
        difficulty: article.difficulty,
        source: article.source,
        author: article.author,
        description: article.description,
        wordCount: article.wordCount,
        estimatedMinutes: article.estimatedMinutes,
        createdAt: new Date(article.createdAt),
        tags: article.tags?.join(",") ?? null,
        isBuiltIn: true
      }
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
