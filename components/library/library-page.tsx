"use client";

import { useMemo, useState, useTransition } from "react";
import { Search, Sparkles } from "lucide-react";
import type { CustomArticleSubmissionStatus } from "@prisma/client";

import { ArticleCard } from "@/components/library/article-card";
import { CustomArticlePanel } from "@/components/library/custom-article-panel";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toggleFavoriteArticleAction } from "@/app/library/actions";
import { filterArticles } from "@/lib/articles";
import { useLibraryStore } from "@/store/library-store";
import type { Article, ArticleFilterState } from "@/types";

interface CustomSubmissionListItem {
  id: string;
  title: string;
  description: string;
  language: string;
  difficulty: string;
  status: CustomArticleSubmissionStatus;
  estimatedMinutes: number;
  wordCount: number;
  createdAt: string;
}

interface LibraryPageProps {
  articles: Article[];
  articleStateMap?: Record<string, { isFavorite: boolean; lastViewedAt: string | null; lastPracticedAt: string | null }>;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  customSubmissions?: CustomSubmissionListItem[];
}

const defaultFilters: ArticleFilterState = {
  search: "",
  language: "all",
  category: "all",
  difficulty: "all",
  length: "all",
  favoritesOnly: false
};

export function LibraryPage({
  articles: serverArticles,
  articleStateMap,
  isAuthenticated,
  isAdmin,
  customSubmissions = []
}: LibraryPageProps) {
  const localFavoriteIds = useLibraryStore((state) => state.favoriteIds);
  const toggleFavorite = useLibraryStore((state) => state.toggleFavorite);
  const localRecentArticleIds = useLibraryStore((state) => state.recentArticleIds);
  const [optimisticFavoriteIds, setOptimisticFavoriteIds] = useState<string[] | null>(null);
  const [isPending, startTransition] = useTransition();

  const [filters, setFilters] = useState<ArticleFilterState>(defaultFilters);

  const articles = useMemo(() => [...serverArticles], [serverArticles]);
  const favoriteIds = useMemo(() => {
    if (optimisticFavoriteIds) {
      return optimisticFavoriteIds;
    }

    if (!isAuthenticated) {
      return localFavoriteIds;
    }

    return Object.entries(articleStateMap ?? {})
      .filter(([, state]) => state.isFavorite)
      .map(([articleId]) => articleId);
  }, [articleStateMap, isAuthenticated, localFavoriteIds, optimisticFavoriteIds]);
  const recentArticleIds = useMemo(() => {
    if (!isAuthenticated) {
      return localRecentArticleIds;
    }

    return Object.entries(articleStateMap ?? {})
      .filter(([, state]) => state.lastViewedAt)
      .sort((left, right) => {
        const leftTime = left[1].lastViewedAt ? new Date(left[1].lastViewedAt).getTime() : 0;
        const rightTime = right[1].lastViewedAt ? new Date(right[1].lastViewedAt).getTime() : 0;
        return rightTime - leftTime;
      })
      .map(([articleId]) => articleId);
  }, [articleStateMap, isAuthenticated, localRecentArticleIds]);
  const filtered = useMemo(() => filterArticles(articles, filters, favoriteIds), [articles, favoriteIds, filters]);
  const recentTitles = useMemo(
    () =>
      recentArticleIds
        .map((id) => articles.find((article) => article.id === id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [articles, recentArticleIds]
  );

  const handleToggleFavorite = async (articleId: string) => {
    if (!isAuthenticated) {
      toggleFavorite(articleId);
      return;
    }

    const nextFavoriteIds = favoriteIds.includes(articleId)
      ? favoriteIds.filter((id) => id !== articleId)
      : [articleId, ...favoriteIds];

    setOptimisticFavoriteIds(nextFavoriteIds);

    startTransition(async () => {
      try {
        await toggleFavoriteArticleAction(articleId);
      } catch {
        setOptimisticFavoriteIds(null);
        return;
      }

      setOptimisticFavoriteIds(null);
    });
  };

  return (
    <div className="page-width grid gap-8 pb-14">
      <section className="border-b border-border/60 pb-7">
        <Badge className="mb-4">文章型打字训练</Badge>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.6fr)]">
          <div>
            <h1 className="max-w-4xl text-[clamp(2.4rem,4vw,4.8rem)] font-medium tracking-[-0.06em]">
              从随机词切换到真实文章，练的是输入，更是节奏。
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-8 text-textMuted">
              筛选中文、英文和中英混排内容，按难度与篇幅安排练习。支持收藏、自定义导入、练习记录回看和测试模式切换。
            </p>
          </div>
          <div className="space-y-4 border-l border-border/60 pl-6 text-sm text-textMuted">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em]">最近练习</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {recentTitles.length ? (
                  recentTitles.map((article) => <Badge key={article.id}>{article.title}</Badge>)
                ) : (
                  <span>还没有最近记录，先挑一篇文章开始。</span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/about" variant="secondary" size="sm">
                了解网站
              </ButtonLink>
              {isAdmin ? (
                <ButtonLink href="/admin" variant="secondary" size="sm">
                  管理数据库文章
                </ButtonLink>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid gap-6">
          <section className="border-b border-border/60 pb-6">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2 text-xl font-medium">
                <Sparkles size={18} />
                文章筛选
              </CardTitle>
              <CardDescription>针对语言、分类、难度和字数做组合筛选。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <label className="relative md:col-span-2">
                <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" size={16} />
                <input
                  value={filters.search}
                  onChange={(event) => setFilters((state) => ({ ...state, search: event.target.value }))}
                  placeholder="搜索文章标题、作者、描述"
                  className="h-11 w-full rounded-full border border-border bg-panelStrong pl-11 pr-4 text-sm text-text placeholder:text-textMuted"
                />
              </label>

              <select
                value={filters.language}
                onChange={(event) => setFilters((state) => ({ ...state, language: event.target.value as ArticleFilterState["language"] }))}
                className="h-11 rounded-full border border-border bg-panelStrong px-4 text-sm text-text"
              >
                <option value="all">全部语言</option>
                <option value="zh">中文</option>
                <option value="en">英文</option>
                <option value="mixed">中英混排</option>
              </select>

              <select
                value={filters.category}
                onChange={(event) => setFilters((state) => ({ ...state, category: event.target.value as ArticleFilterState["category"] }))}
                className="h-11 rounded-full border border-border bg-panelStrong px-4 text-sm text-text"
              >
                <option value="all">全部分类</option>
                <option value="散文">散文</option>
                <option value="新闻">新闻</option>
                <option value="科技">科技</option>
                <option value="励志">励志</option>
                <option value="经典名篇">经典名篇</option>
                <option value="自定义">自定义</option>
              </select>

              <select
                value={filters.difficulty}
                onChange={(event) =>
                  setFilters((state) => ({ ...state, difficulty: event.target.value as ArticleFilterState["difficulty"] }))
                }
                className="h-11 rounded-full border border-border bg-panelStrong px-4 text-sm text-text"
              >
                <option value="all">全部难度</option>
                <option value="初级">初级</option>
                <option value="中级">中级</option>
                <option value="高级">高级</option>
              </select>

              <select
                value={filters.length}
                onChange={(event) => setFilters((state) => ({ ...state, length: event.target.value as ArticleFilterState["length"] }))}
                className="h-11 rounded-full border border-border bg-panelStrong px-4 text-sm text-text"
              >
                <option value="all">全部篇幅</option>
                <option value="短文">短文</option>
                <option value="中篇">中篇</option>
                <option value="长文">长文</option>
              </select>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                className={`rounded-full border px-4 py-2 text-sm transition ${
                  filters.favoritesOnly
                    ? "border-text/18 text-text"
                    : "border-border text-textMuted hover:border-text/16 hover:text-text"
                }`}
                onClick={() => setFilters((state) => ({ ...state, favoritesOnly: !state.favoritesOnly }))}
              >
                仅看收藏
              </button>
              <button
                className="rounded-full border border-border px-4 py-2 text-sm text-textMuted transition hover:border-text/16 hover:text-text"
                onClick={() => setFilters(defaultFilters)}
              >
                重置筛选
              </button>
              {isPending ? <span className="text-sm text-textMuted">正在同步收藏...</span> : null}
            </div>
          </section>

          <div className="grid gap-1">
            {filtered.map((article) => (
              <ArticleCard
                key={article.id}
                article={article}
                isFavorite={favoriteIds.includes(article.id)}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </div>

          {filtered.length === 0 ? (
            <Card className="p-8">
              <div className="text-lg font-medium">没有匹配的文章</div>
              <div className="mt-2 text-sm leading-7 text-textMuted">
                可以调整筛选条件，或者在右侧提交你自己的文章等待审核。
              </div>
            </Card>
          ) : null}
        </div>

        <div className="grid gap-6">
          <CustomArticlePanel isAuthenticated={isAuthenticated} initialSubmissions={customSubmissions} />
        </div>
      </div>
    </div>
  );
}
