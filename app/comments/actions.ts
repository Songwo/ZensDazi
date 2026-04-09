"use server";

import { revalidatePath } from "next/cache";

import { createArticleCommentForUser } from "@/lib/article-comments";
import { requireUser } from "@/lib/auth";

export async function submitArticleCommentAction(input: {
  articleId: string;
  articleTitle: string;
  content: string;
}) {
  const user = await requireUser();
  const comment = await createArticleCommentForUser(user.id, input);

  revalidatePath(`/practice/${input.articleId}`);
  revalidatePath("/me");

  return comment;
}
