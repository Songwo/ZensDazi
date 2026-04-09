import { getArticleComments } from "@/lib/article-comments";
import { TypingWorkspace } from "@/components/typing/typing-workspace";
import { getCurrentUser } from "@/lib/auth";
import { getAllArticlesServer, getArticleByIdServer } from "@/lib/articles-server";

export default async function PracticePage({
  params,
  searchParams
}: {
  params: { articleId: string };
  searchParams: { mode?: string };
}) {
  const mode = searchParams.mode === "test" ? "test" : "practice";
  const user = await getCurrentUser();
  const [article, serverArticles, comments] = await Promise.all([
    getArticleByIdServer(params.articleId),
    getAllArticlesServer(),
    getArticleComments(params.articleId).catch(() => [])
  ]);

  return (
    <TypingWorkspace
      article={article}
      serverArticles={serverArticles}
      comments={comments}
      mode={mode}
      isAuthenticated={Boolean(user?.id)}
      headerUser={user}
    />
  );
}
