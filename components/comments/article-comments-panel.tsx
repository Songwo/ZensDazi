"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { MessageSquareText, Send } from "lucide-react";

import { submitArticleCommentAction } from "@/app/comments/actions";
import { AvatarImage } from "@/components/ui/avatar-image";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

type CommentItem = {
  id: string;
  articleId: string;
  articleTitle: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
    headline: string | null;
  };
};

function displayName(comment: CommentItem) {
  return comment.user.name || comment.user.email || "匿名用户";
}

function displayInitial(comment: CommentItem) {
  return displayName(comment).slice(0, 1).toUpperCase();
}

export function ArticleCommentsPanel({
  articleId,
  articleTitle,
  isAuthenticated,
  initialComments
}: {
  articleId: string;
  articleTitle: string;
  isAuthenticated?: boolean;
  initialComments: CommentItem[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [content, setContent] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <Card className="p-6 md:p-7">
      <CardHeader className="p-0">
        <CardTitle className="flex items-center gap-2">
          <MessageSquareText size={18} />
          文章评论
        </CardTitle>
        <CardDescription>已接入前台评论能力，登录后即可针对当前文章交流练习感受。</CardDescription>
      </CardHeader>

      <div className="mt-6 grid gap-4">
        {isAuthenticated ? (
          <>
            <textarea
              rows={4}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="写下你的练习心得、纠错建议或对文章内容的看法。"
              className="rounded-[24px] border border-border bg-panelStrong px-4 py-4 text-sm leading-7 text-text"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-textMuted">建议控制在 500 字以内。</div>
              <Button
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    try {
                      const comment = await submitArticleCommentAction({
                        articleId,
                        articleTitle,
                        content
                      });
                      setComments((state) => [comment, ...state]);
                      setContent("");
                      setMessage("评论已发布。");
                    } catch (error) {
                      setMessage(error instanceof Error ? error.message : "评论提交失败。");
                    }
                  })
                }
              >
                <Send size={15} />
                发布评论
              </Button>
            </div>
          </>
        ) : (
          <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
            登录后可以参与文章评论与互动。
            <Link href="/login" className="ml-2 text-text underline underline-offset-4">
              立即登录
            </Link>
          </div>
        )}

        {message ? (
          <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-sm text-textMuted">
            {message}
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-4">
        {comments.length ? (
          comments.map((comment) => (
            <div key={comment.id} className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
              <div className="flex items-start gap-3">
                <AvatarImage
                  src={comment.user.image}
                  alt={displayName(comment)}
                  fallback={displayInitial(comment)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] border border-border/70 bg-panel text-sm font-medium text-textMuted"
                  sizes="44px"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-medium text-text">{displayName(comment)}</div>
                      <div className="text-sm text-textMuted">{comment.user.headline || comment.user.email || "前台用户"}</div>
                    </div>
                    <div className="text-sm text-textMuted">{formatDateTime(comment.createdAt)}</div>
                  </div>
                  <div className="mt-3 text-sm leading-7 text-textMuted">{comment.content}</div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-[22px] border border-dashed border-border bg-panelStrong px-4 py-5 text-sm leading-7 text-textMuted">
            这篇文章还没有评论。你可以成为第一个留下练习心得的人。
          </div>
        )}
      </div>
    </Card>
  );
}
