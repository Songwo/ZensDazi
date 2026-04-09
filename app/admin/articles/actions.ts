"use server";

import { CustomArticleSubmissionStatus } from "@prisma/client";
import { redirect } from "next/navigation";

import { signOut } from "@/auth";
import articlesJson from "@/data/articles.json";
import { prepareArticleDraft } from "@/lib/article-records";
import { enrichArticle } from "@/lib/article-parser";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Article } from "@/types";

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

async function createArticleRecordFromDraft(input: {
  title: string;
  content: string;
  language?: string;
  category?: string;
  difficulty?: string;
  author?: string;
  description?: string;
  source?: string;
  tags?: string | null;
}) {
  const article = prepareArticleDraft(input);

  await prisma.articleRecord.create({
    data: {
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
      tags: article.tags,
      isBuiltIn: false
    }
  });

  return article;
}

export async function logoutAdminAction() {
  await signOut({ redirectTo: "/admin/login?logout=1" });
}

export async function createArticleAction(formData: FormData) {
  await requireAdmin();

  try {
    await createArticleRecordFromDraft({
      title: getString(formData, "title"),
      content: getString(formData, "content"),
      language: getString(formData, "language") || "zh",
      category: getString(formData, "category") || "自定义",
      difficulty: getString(formData, "difficulty") || "中级",
      author: getString(formData, "author") || "后台录入",
      source: getString(formData, "source") || "管理后台",
      description: getString(formData, "description") || "来自数据库文章库。",
      tags: getString(formData, "tags") || null
    });
  } catch {
    redirect("/admin/articles?error=invalid");
  }

  redirect("/admin/articles?created=1");
}

export async function approveCustomArticleSubmissionAction(formData: FormData) {
  const admin = await requireAdmin();
  const submissionId = getString(formData, "submissionId");

  if (!submissionId) {
    redirect("/admin/articles");
  }

  const submission = await prisma.customArticleSubmission.findUnique({
    where: { id: submissionId }
  });

  if (!submission || submission.status !== CustomArticleSubmissionStatus.PENDING) {
    redirect("/admin/articles");
  }

  await createArticleRecordFromDraft({
    title: submission.title,
    content: submission.content,
    language: submission.language,
    category: submission.category,
    difficulty: submission.difficulty,
    author: submission.author,
    description: submission.description,
    source: "用户投稿"
  });

  await prisma.customArticleSubmission.update({
    where: { id: submission.id },
    data: {
      status: CustomArticleSubmissionStatus.APPROVED,
      reviewedById: admin.id,
      reviewedAt: new Date()
    }
  });

  redirect("/admin/articles?approved=1");
}

export async function rejectCustomArticleSubmissionAction(formData: FormData) {
  const admin = await requireAdmin();
  const submissionId = getString(formData, "submissionId");

  if (!submissionId) {
    redirect("/admin/articles");
  }

  await prisma.customArticleSubmission.update({
    where: { id: submissionId },
    data: {
      status: CustomArticleSubmissionStatus.REJECTED,
      reviewedById: admin.id,
      reviewedAt: new Date()
    }
  });

  redirect("/admin/articles?rejected=1");
}

export async function deleteArticleAction(formData: FormData) {
  await requireAdmin();

  const id = getString(formData, "id");

  if (!id) {
    redirect("/admin/articles");
  }

  await prisma.articleRecord.delete({
    where: { id }
  });

  redirect("/admin/articles?deleted=1");
}

export async function seedBuiltInArticlesAction() {
  await requireAdmin();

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

  redirect("/admin/articles?seeded=1");
}
