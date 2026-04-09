import articlesJson from "@/data/articles.json";
import { enrichArticle, getLengthBucket } from "@/lib/article-parser";
import type { Article, ArticleFilterState } from "@/types";

const builtInArticles = (articlesJson as Article[]).map(enrichArticle);

export function getBuiltInArticles() {
  return builtInArticles;
}

export function getArticleById(articleId: string) {
  return builtInArticles.find((article) => article.id === articleId) ?? null;
}

export function filterArticles(
  articles: Article[],
  filters: ArticleFilterState,
  favoriteIds: string[]
) {
  const search = filters.search.trim().toLowerCase();

  return articles.filter((article) => {
    if (filters.language !== "all" && article.language !== filters.language) {
      return false;
    }

    if (filters.category !== "all" && article.category !== filters.category) {
      return false;
    }

    if (filters.difficulty !== "all" && article.difficulty !== filters.difficulty) {
      return false;
    }

    if (filters.length !== "all" && getLengthBucket(article.wordCount) !== filters.length) {
      return false;
    }

    if (filters.favoritesOnly && !favoriteIds.includes(article.id)) {
      return false;
    }

    if (!search) {
      return true;
    }

    const haystack = [
      article.title,
      article.description,
      article.author,
      article.category,
      article.language
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(search);
  });
}
