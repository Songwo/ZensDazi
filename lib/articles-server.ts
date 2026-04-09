import { unstable_noStore as noStore } from "next/cache";

import articlesJson from "@/data/articles.json";
import { enrichArticle } from "@/lib/article-parser";
import { prisma } from "@/lib/prisma";
import type { Article } from "@/types";

function mapRecordToArticle(record: {
  id: string;
  title: string;
  content: string;
  language: string;
  category: string;
  difficulty: string;
  source: string;
  author: string;
  description: string;
  wordCount: number;
  estimatedMinutes: number;
  createdAt: Date;
  tags: string | null;
}) {
  return enrichArticle({
    id: record.id,
    title: record.title,
    content: record.content,
    language: record.language as Article["language"],
    category: record.category as Article["category"],
    difficulty: record.difficulty as Article["difficulty"],
    source: record.source,
    author: record.author,
    description: record.description,
    wordCount: record.wordCount,
    estimatedMinutes: record.estimatedMinutes,
    createdAt: record.createdAt.toISOString(),
    tags: record.tags ? record.tags.split(",").filter(Boolean) : undefined
  });
}

function getFallbackArticles() {
  return (articlesJson as Article[]).map(enrichArticle);
}

export async function getAllArticlesServer() {
  noStore();

  try {
    const records = await prisma.articleRecord.findMany({
      orderBy: [{ createdAt: "desc" }]
    });

    if (!records.length) {
      return getFallbackArticles();
    }

    return records.map(mapRecordToArticle);
  } catch {
    return getFallbackArticles();
  }
}

export async function getArticleByIdServer(articleId: string) {
  noStore();

  try {
    const record = await prisma.articleRecord.findUnique({
      where: { id: articleId }
    });

    if (record) {
      return mapRecordToArticle(record);
    }
  } catch {
    return getFallbackArticles().find((article) => article.id === articleId) ?? null;
  }

  return getFallbackArticles().find((article) => article.id === articleId) ?? null;
}
