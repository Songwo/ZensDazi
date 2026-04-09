import { prisma } from "@/lib/prisma";

function normalizeContent(content: string) {
  return content.trim().replace(/\r\n/g, "\n");
}

export async function getArticleComments(articleId: string) {
  if (!articleId) {
    return [];
  }

  const comments = await prisma.articleComment.findMany({
    where: { articleId },
    orderBy: [{ createdAt: "desc" }],
    take: 50,
    select: {
      id: true,
      articleId: true,
      articleTitle: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          headline: true
        }
      }
    }
  });

  return comments.map((comment) => ({
    id: comment.id,
    articleId: comment.articleId,
    articleTitle: comment.articleTitle,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    user: comment.user
  }));
}

export async function createArticleCommentForUser(userId: string, input: {
  articleId: string;
  articleTitle: string;
  content: string;
}) {
  const articleId = input.articleId.trim();
  const articleTitle = input.articleTitle.trim() || "未命名文章";
  const content = normalizeContent(input.content);

  if (!articleId) {
    throw new Error("Article id is required.");
  }

  if (content.length < 2) {
    throw new Error("评论内容至少需要 2 个字符。");
  }

  if (content.length > 500) {
    throw new Error("评论内容不能超过 500 个字符。");
  }

  const comment = await prisma.articleComment.create({
    data: {
      articleId,
      articleTitle,
      userId,
      content
    },
    select: {
      id: true,
      articleId: true,
      articleTitle: true,
      content: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          headline: true
        }
      }
    }
  });

  return {
    id: comment.id,
    articleId: comment.articleId,
    articleTitle: comment.articleTitle,
    content: comment.content,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    user: comment.user
  };
}
