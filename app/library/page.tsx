import { LibraryPage } from "@/components/library/library-page";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getAllArticlesServer } from "@/lib/articles-server";
import { prisma } from "@/lib/prisma";
import { getUserArticleStateMap } from "@/lib/user-progress";

export default async function ArticleLibraryPage() {
  const user = await getCurrentUser();
  const [articles, articleStateMap, customSubmissions] = await Promise.all([
    getAllArticlesServer(),
    user ? getUserArticleStateMap(user.id) : Promise.resolve({}),
    user
      ? prisma.customArticleSubmission
          .findMany({
            where: { userId: user.id },
            orderBy: [{ createdAt: "desc" }],
            take: 20,
            select: {
              id: true,
              title: true,
              description: true,
              language: true,
              difficulty: true,
              status: true,
              estimatedMinutes: true,
              wordCount: true,
              createdAt: true
            }
          })
          .then((submissions) =>
            submissions.map((submission) => ({
              ...submission,
              createdAt: submission.createdAt.toISOString()
            }))
          )
          .catch(() => [])
      : Promise.resolve([])
  ]);

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={user} />
      <LibraryPage
        articles={articles}
        articleStateMap={articleStateMap}
        isAuthenticated={Boolean(user?.id)}
        isAdmin={user?.role === "ADMIN"}
        customSubmissions={customSubmissions}
      />
    </main>
  );
}
