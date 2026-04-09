"use client";

import { motion } from "framer-motion";
import { Bookmark, Clock3, FileText, Flame, Languages, Play, Timer } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { getLengthBucket } from "@/lib/article-parser";
import { formatNumber } from "@/lib/utils";
import type { Article } from "@/types";

interface ArticleCardProps {
  article: Article;
  isFavorite: boolean;
  onToggleFavorite: (articleId: string) => void | Promise<void>;
}

export function ArticleCard({
  article,
  isFavorite,
  onToggleFavorite
}: ArticleCardProps) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border-b border-border/60 py-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{article.language === "zh" ? "中文" : article.language === "en" ? "English" : "中英混排"}</Badge>
            <Badge>{article.category}</Badge>
            <Badge>{article.difficulty}</Badge>
          </div>
          <h3 className="mt-3 text-[24px] font-medium tracking-[-0.03em] text-text">{article.title}</h3>
          <p className="mt-2 max-w-[72ch] text-sm leading-7 text-textMuted">{article.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-textMuted">
            <span className="inline-flex items-center gap-1.5">
              <FileText size={14} />
              {formatNumber(article.wordCount)} 字 / 词
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 size={14} />
              约 {article.estimatedMinutes} 分钟
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Languages size={14} />
              {getLengthBucket(article.wordCount)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flame size={14} />
              {article.author}
            </span>
          </div>
        </div>

        <button
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/60 text-textMuted transition hover:border-text/18 hover:text-text"
          onClick={() => {
            void onToggleFavorite(article.id);
          }}
          aria-label={isFavorite ? "取消收藏" : "收藏文章"}
        >
          <Bookmark size={15} className={isFavorite ? "fill-current text-text" : ""} />
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink href={`/practice/${article.id}?mode=practice`} size="sm">
          <Play size={14} />
          开始练习
        </ButtonLink>
        <ButtonLink href={`/practice/${article.id}?mode=test`} variant="secondary" size="sm">
          <Timer size={14} />
          开始测试
        </ButtonLink>
      </div>
    </motion.article>
  );
}
