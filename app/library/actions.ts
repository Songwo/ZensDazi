"use server";

import { getCurrentUser, requireUser } from "@/lib/auth";
import { prepareArticleDraft } from "@/lib/article-records";
import { prisma } from "@/lib/prisma";
import {
  markArticlePracticed,
  toggleFavoriteArticle,
  touchUserArticleView,
  updateDailyGoalPreference
} from "@/lib/user-progress";
import type { ArticleCategory, ArticleDifficulty, ArticleLanguage } from "@/types";

interface CustomArticleSubmissionInput {
  title: string;
  content: string;
  language: ArticleLanguage;
  category: ArticleCategory;
  difficulty: ArticleDifficulty;
  author: string;
  description: string;
}

function getString(value: string) {
  return String(value ?? "").trim();
}

function normalizeCustomArticleInput(input: CustomArticleSubmissionInput) {
  return {
    title: getString(input.title),
    content: getString(input.content),
    language: input.language,
    category: input.category,
    difficulty: input.difficulty,
    author: getString(input.author) || "用户投稿",
    description: getString(input.description) || "来自用户投稿。"
  };
}

export async function submitCustomArticleAction(input: CustomArticleSubmissionInput) {
  const user = await requireUser();
  const payload = normalizeCustomArticleInput(input);
  const article = prepareArticleDraft({
    title: payload.title,
    content: payload.content,
    language: payload.language,
    category: payload.category,
    difficulty: payload.difficulty,
    author: payload.author,
    description: payload.description,
    source: "用户投稿"
  });

  const submission = await prisma.customArticleSubmission.create({
    data: {
      userId: user.id,
      title: article.title,
      content: article.content,
      language: article.language,
      category: article.category,
      difficulty: article.difficulty,
      author: article.author,
      description: article.description,
      wordCount: article.wordCount,
      estimatedMinutes: article.estimatedMinutes,
      status: "PENDING"
    }
  });

  return {
    id: submission.id,
    status: submission.status
  };
}

export async function touchUserArticleViewAction(articleId: string) {
  const user = await getCurrentUser();

  if (!user?.id) {
    return null;
  }

  await touchUserArticleView(user.id, articleId);
  return { ok: true };
}

export async function updateDailyGoalMinutesAction(dailyGoalMinutes: number) {
  const user = await requireUser();

  if (!Number.isFinite(dailyGoalMinutes) || dailyGoalMinutes <= 0) {
    throw new Error("Invalid daily goal minutes");
  }

  const preference = await updateDailyGoalPreference(user.id, Math.round(dailyGoalMinutes));
  return { dailyGoalMinutes: preference.dailyGoalMinutes };
}

export async function toggleFavoriteArticleAction(articleId: string) {
  const user = await requireUser();
  const isFavorite = await toggleFavoriteArticle(user.id, articleId);
  return { isFavorite };
}

export async function markArticlePracticedAction(articleId: string) {
  const user = await getCurrentUser();

  if (!user?.id) {
    return null;
  }

  await markArticlePracticed(user.id, articleId);
  return { ok: true };
}
