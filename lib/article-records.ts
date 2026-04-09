import { normalizeContent, slugifyTitle } from "@/lib/utils";

const CJK_RE = /[\u3400-\u9fff]/g;
const LATIN_TOKEN_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

function countUnits(content: string) {
  const cjkCount = content.match(CJK_RE)?.length ?? 0;
  const latinWords = content.match(LATIN_TOKEN_RE)?.length ?? 0;
  const nonWhitespaceChars = content.replace(/\s/g, "").length;
  const charDrivenMinutes = nonWhitespaceChars / 260;
  const mixedMinutes = cjkCount / 220 + latinWords / 45;

  return {
    wordCount: cjkCount + latinWords,
    estimatedMinutes: Math.max(1, Math.ceil(Math.max(charDrivenMinutes, mixedMinutes, 0.6)))
  };
}

function buildArticleId(title: string) {
  const base = slugifyTitle(title) || "article";
  return `${base}-${Date.now().toString(36)}`;
}

export interface ArticleDraftInput {
  title: string;
  content: string;
  language?: string;
  category?: string;
  difficulty?: string;
  author?: string;
  description?: string;
  source?: string;
  tags?: string | null;
}

export function prepareArticleDraft(input: ArticleDraftInput) {
  const title = String(input.title ?? "").trim();
  const content = normalizeContent(String(input.content ?? "")).trim();
  const language = String(input.language ?? "zh").trim() || "zh";
  const category = String(input.category ?? "自定义").trim() || "自定义";
  const difficulty = String(input.difficulty ?? "中级").trim() || "中级";
  const author = String(input.author ?? "本地投稿").trim() || "本地投稿";
  const description = String(input.description ?? "来自用户投稿。").trim() || "来自用户投稿。";
  const source = String(input.source ?? "用户投稿").trim() || "用户投稿";
  const tags = input.tags?.trim() || null;

  if (title.length < 2) {
    throw new Error("标题至少需要 2 个字符");
  }

  if (content.replace(/\s/g, "").length < 20) {
    throw new Error("正文内容不能为空");
  }

  if (content.length < 60) {
    throw new Error("正文至少需要 60 个字符");
  }

  return {
    id: buildArticleId(title),
    title,
    content,
    language,
    category,
    difficulty,
    author,
    description,
    source,
    tags,
    ...countUnits(content)
  };
}
