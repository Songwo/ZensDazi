export type ArticleLanguage = "zh" | "en" | "mixed";
export type ArticleCategory =
  | "散文"
  | "新闻"
  | "科技"
  | "励志"
  | "经典名篇"
  | "自定义";
export type ArticleDifficulty = "初级" | "中级" | "高级";
export type ArticleLengthBucket = "短文" | "中篇" | "长文";
export type TypingMode = "practice" | "test";
export type SegmentMode = "full" | "paragraph";
export type HighlightMode = "char" | "paragraph";
export type ThemeMode = "light" | "dark";
export type TestPreset = "article" | "paragraph" | 60 | 180 | 300;

export interface Article {
  id: string;
  title: string;
  content: string;
  language: ArticleLanguage;
  category: ArticleCategory;
  difficulty: ArticleDifficulty;
  source: string;
  author: string;
  description: string;
  wordCount: number;
  estimatedMinutes: number;
  createdAt: string;
  tags?: string[];
}

export interface ParagraphMeta {
  index: number;
  text: string;
  start: number;
  end: number;
  length: number;
}

export interface ArticleFilterState {
  search: string;
  language: "all" | ArticleLanguage;
  category: "all" | ArticleCategory;
  difficulty: "all" | ArticleDifficulty;
  length: "all" | ArticleLengthBucket;
  favoritesOnly: boolean;
}

export interface KeySuggestion {
  label: string;
  display: string;
  hand?: "left" | "right" | "thumb";
  row?: "number" | "top" | "home" | "bottom" | "space";
  isImeProxy?: boolean;
}

export interface ParagraphStats {
  paragraphIndex: number;
  correctChars: number;
  mistakeCount: number;
  accuracy: number;
  elapsedMs: number;
}

export interface ErrorHeatmapEntry {
  target: string;
  actual: string;
  count: number;
}

export interface TypingMetrics {
  elapsedMs: number;
  cpm: number;
  wpm: number;
  accuracy: number;
  progress: number;
  correctChars: number;
  typedChars: number;
  activeErrors: number;
  mistakeCount: number;
  remainingChars: number;
}

export interface TypingCommitEvent {
  id: number;
  insertedText: string;
  removedCount: number;
  mistakeDelta: number;
  hasError: boolean;
  includesNewline: boolean;
  advancedBy: number;
  at: number;
}

export interface SessionProgress {
  articleId: string;
  mode: TypingMode;
  typedText: string;
  elapsedMs: number;
  mistakeCount: number;
  paragraphIndex: number;
  segmentMode: SegmentMode;
  autoAdvance: boolean;
  testPreset: TestPreset;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryRecord {
  id: string;
  articleId: string;
  articleTitle: string;
  articleDescription?: string;
  articleAuthor?: string;
  articleSource?: string;
  mode: TypingMode;
  language: ArticleLanguage;
  completed: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  cpm: number;
  wpm: number;
  accuracy: number;
  progress: number;
  correctChars: number;
  typedChars: number;
  totalChars: number;
  mistakeCount: number;
  paragraphStats: ParagraphStats[];
  errorHeatmap: ErrorHeatmapEntry[];
  brokeBest: boolean;
  preset: TestPreset;
}

export interface UserSettings {
  theme: ThemeMode;
  fontScale: number;
  lineHeight: number;
  showKeyboard: boolean;
  showFingerHints: boolean;
  showHandZones: boolean;
  highlightMode: HighlightMode;
  focusMode: boolean;
  dailyGoalMinutes: number;
  soundEnabled: boolean;
  soundVolume: number;
  bgmEnabled: boolean;
}

export interface SessionCompletePayload {
  typedText: string;
  targetText: string;
  startedAt: string;
  finishedAt: string;
  metrics: TypingMetrics;
  paragraphStats: ParagraphStats[];
  errorHeatmap: ErrorHeatmapEntry[];
  segmentMode: SegmentMode;
  paragraphIndex: number;
  preset: TestPreset;
  completed: boolean;
}
