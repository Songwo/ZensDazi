"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import type { Article } from "@/types";

interface SearchPaletteProps {
  open: boolean;
  articles: Article[];
  onClose: () => void;
  onSelect: (articleId: string) => void;
}

export function SearchPalette({ open, articles, onClose, onSelect }: SearchPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) {
      setQuery("");
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return articles.slice(0, 8);
    }

    return articles.filter((article) =>
      [article.title, article.description, article.author].join(" ").toLowerCase().includes(q)
    );
  }, [articles, query]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-start bg-bg/64 px-5 py-20 md:px-8">
      <div className="mx-auto w-full max-w-3xl border border-border/70 bg-panel px-4 py-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-textMuted" size={16} />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索文章标题，按 Ctrl/Cmd + K 可随时打开"
            className="h-11 w-full rounded-full border border-border bg-transparent pl-11 pr-4 text-sm"
          />
        </div>

        <div className="mt-4 grid max-h-[420px] gap-1 overflow-y-auto">
          {matches.map((article) => (
            <button
              key={article.id}
              className="border-b border-border/60 px-4 py-4 text-left transition hover:bg-text/[0.02]"
              onClick={() => {
                onSelect(article.id);
                onClose();
              }}
            >
              <div className="font-medium">{article.title}</div>
              <div className="mt-1 text-sm text-textMuted">
                {article.category} · {article.difficulty} · {article.language}
              </div>
            </button>
          ))}
        </div>

        <button className="mt-4 text-sm text-textMuted transition hover:text-text" onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  );
}
