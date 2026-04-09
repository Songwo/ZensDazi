"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { ArrowLeft, ExternalLink, History, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { SearchPalette } from "@/components/typing/search-palette";
import { StatusBar } from "@/components/typing/status-bar";
import { TestSetupOverlay } from "@/components/typing/test-setup-overlay";
import { TypingView } from "@/components/typing/typing-view";
import { VirtualKeyboard } from "@/components/typing/virtual-keyboard";
import { ArticleCommentsPanel } from "@/components/comments/article-comments-panel";
import { ControlDock } from "@/components/typing/control-dock";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";
import { useBeforeUnload } from "@/hooks/useBeforeUnload";
import { useHydrated } from "@/hooks/useHydrated";
import { useTypingAudio } from "@/hooks/useTypingAudio";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { useTypingSession } from "@/hooks/useTypingSession";
import { touchUserArticleViewAction, markArticlePracticedAction } from "@/app/library/actions";
import { saveTypingRecordAction } from "@/app/practice/[articleId]/actions";
import { createHistoryRecordId } from "@/lib/persistence";
import { formatAccuracy } from "@/lib/utils";
import { useHistoryStore } from "@/store/history-store";
import { useLibraryStore } from "@/store/library-store";
import { useSessionStore } from "@/store/session-store";
import { useSettingsStore } from "@/store/settings-store";
import type { Article, SessionCompletePayload, TypingMode } from "@/types";

interface TypingWorkspaceProps {
  article: Article | null;
  serverArticles: Article[];
  comments: Array<{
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
  }>;
  mode: TypingMode;
  isAuthenticated?: boolean;
  headerUser?: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: "USER" | "ADMIN";
  } | null;
}

function createFallbackArticle() {
  return {
    id: "",
    title: "",
    content: "",
    language: "zh" as const,
    category: "自定义" as const,
    difficulty: "初级" as const,
    source: "",
    author: "",
    description: "",
    wordCount: 0,
    estimatedMinutes: 0,
    createdAt: new Date().toISOString()
  };
}

export function TypingWorkspace({
  article: initialArticle,
  serverArticles,
  comments,
  mode,
  isAuthenticated,
  headerUser
}: TypingWorkspaceProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const pushRecent = useLibraryStore((state) => state.pushRecent);
  const addRecord = useHistoryStore((state) => state.addRecord);
  const setLatestRecordId = useSessionStore((state) => state.setLatestRecordId);
  const quickSwitchOpen = useSessionStore((state) => state.quickSwitchOpen);
  const setQuickSwitchOpen = useSessionStore((state) => state.setQuickSwitchOpen);
  const showKeyboard = useSettingsStore((state) => state.showKeyboard);
  const focusMode = useSettingsStore((state) => state.focusMode);
  const soundEnabled = useSettingsStore((state) => state.soundEnabled);
  const soundVolume = useSettingsStore((state) => state.soundVolume);
  const [isSavingResult, startSavingResult] = useTransition();

  const articles = serverArticles;
  const article = initialArticle;
  const paragraphCount = Math.max(article?.content.split(/\n{2,}/).filter(Boolean).length ?? 0, 1);
  const [testConfigured, setTestConfigured] = useState(mode === "practice");
  const metaText = article
    ? `${article.author} / ${article.source} / ${article.category} / ${article.difficulty} / 预计 ${article.estimatedMinutes} 分钟`
    : "";

  const handleComplete = useCallback(
    (payload: SessionCompletePayload) => {
      if (!article) {
        return;
      }

      const saveLocalRecord = () => {
        const saved = addRecord({
          id: createHistoryRecordId(),
          articleId: article.id,
          articleTitle: article.title,
          articleDescription: article.description,
          articleAuthor: article.author,
          articleSource: article.source,
          mode,
          language: article.language,
          completed: payload.completed,
          startedAt: payload.startedAt,
          finishedAt: payload.finishedAt,
          durationMs: payload.metrics.elapsedMs,
          cpm: payload.metrics.cpm,
          wpm: payload.metrics.wpm,
          accuracy: payload.metrics.accuracy,
          progress: payload.metrics.progress,
          correctChars: payload.metrics.correctChars,
          typedChars: payload.metrics.typedChars,
          totalChars: [...payload.targetText].length,
          mistakeCount: payload.metrics.mistakeCount,
          paragraphStats: payload.paragraphStats,
          errorHeatmap: payload.errorHeatmap,
          brokeBest: false,
          preset: payload.preset
        });

        setLatestRecordId(saved.id);
        router.push(`/results?recordId=${saved.id}`);
      };

      startSavingResult(async () => {
        try {
          const saved = await saveTypingRecordAction({
            articleId: article.id,
            mode,
            payload
          });

          await markArticlePracticedAction(article.id);
          setLatestRecordId(saved.id);
          router.push(`/results?recordId=${saved.id}`);
        } catch {
          saveLocalRecord();
        }
      });
    },
    [addRecord, article, mode, router, setLatestRecordId]
  );

  const session = useTypingSession({
    article: article ?? createFallbackArticle(),
    mode,
    onComplete: handleComplete
  });

  useTypingAudio({
    enabled: soundEnabled,
    volume: soundVolume,
    hasStarted: session.hasStarted,
    isPaused: session.isPaused,
    lastCommitEvent: session.lastCommitEvent,
    lastParagraphFeedback: session.lastParagraphFeedback,
    isComposing: session.isComposing,
    compositionUpdateCount: session.compositionUpdateCount
  });

  useBeforeUnload(Boolean(article && session.hasStarted && !session.isPaused && session.metrics.progress < 1 && !isSavingResult));

  useKeyboardShortcuts({
    enabled: Boolean(article),
    onRestart: session.restart,
    onPauseToggle: session.togglePause,
    onOpenPalette: () => setQuickSwitchOpen(true)
  });

  useEffect(() => {
    if (!article) {
      return;
    }

    pushRecent(article.id);

    if (isAuthenticated) {
      void touchUserArticleViewAction(article.id);
    }
  }, [article, isAuthenticated, pushRecent]);

  if (!hydrated) {
    return (
      <main className="min-h-[100dvh] pb-10">
        <SiteHeader compact user={headerUser} />
        <div className="page-width">
          <Card className="p-8">正在加载练习环境...</Card>
        </div>
      </main>
    );
  }

  if (!article) {
    return (
      <main className="min-h-[100dvh] pb-10">
        <SiteHeader compact user={headerUser} />
        <div className="page-width max-w-[960px]">
          <Card className="p-8">
            <CardHeader className="p-0">
              <CardTitle>文章不存在</CardTitle>
              <CardDescription>可能是该文章已被删除，或尚未通过审核进入正式文章库。</CardDescription>
            </CardHeader>
            <div className="mt-6 flex gap-3">
              <ButtonLink href="/library">返回文章库</ButtonLink>
            </div>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] pb-12">
      <SiteHeader compact user={headerUser} />

      <div className="page-width grid gap-7 pt-5 md:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/library" className="inline-flex items-center gap-2 text-[13px] text-textMuted transition hover:text-text">
              <ArrowLeft size={16} />
              返回文章库
            </Link>
            <Badge>{article.language === "zh" ? "中文" : article.language === "en" ? "English" : "中英混排"}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/history" variant="secondary" size="sm">
              <History size={16} />
              历史记录
            </ButtonLink>
            <button
              onClick={() => setQuickSwitchOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-panelStrong px-4 text-sm text-textMuted transition hover:text-text"
            >
              <ExternalLink size={16} />
              切换文章
            </button>
          </div>
        </div>

        <StatusBar
          articleTitle={article.title}
          metaText={metaText}
          mode={mode}
          metrics={session.metrics}
          preset={session.preset}
          remainingMs={session.remainingMs}
          isPaused={session.isPaused || isSavingResult}
          isComposing={session.isComposing}
          activeParagraphIndex={session.activeParagraphIndex}
          totalParagraphs={paragraphCount}
        />

        {isSavingResult ? (
          <div className="border-b border-border/60 pb-4 text-sm text-textMuted">正在同步本次练习结果...</div>
        ) : null}

        {session.restoreCandidate ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/60 pb-4 text-sm text-textMuted">
            <span>检测到上次未完成进度，可恢复到第 {session.restoreCandidate.typedText.length} 个字符位置。</span>
            <button className="text-text transition hover:text-textMuted" onClick={session.restoreProgress}>
              恢复
            </button>
            <button className="text-textMuted transition hover:text-text" onClick={session.discardRestore}>
              丢弃
            </button>
          </div>
        ) : null}

        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_240px]">
          <div className="editor-width min-w-0">
            <TypingView
              inputRef={session.inputRef}
              composingText={session.composingText}
              targetParagraphs={session.targetParagraphs}
              targetText={session.targetText}
              typedText={session.typedText}
              activeParagraphIndex={session.activeParagraphIndex}
              currentExpectedChar={session.currentExpectedChar}
              hasStarted={session.hasStarted}
              isPaused={session.isPaused || isSavingResult}
              isComposing={session.isComposing}
              countdown={session.countdown}
              onFocus={session.focusInput}
              onInput={session.handleTextChange}
              onCompositionStart={session.handleCompositionStart}
              onCompositionUpdate={session.handleCompositionUpdate}
              onCompositionEnd={session.handleCompositionEnd}
              lastCommitEvent={session.lastCommitEvent}
              lastParagraphFeedback={session.lastParagraphFeedback}
            />

            <div className="mt-6">
              <ControlDock
                isPaused={session.isPaused || isSavingResult}
                segmentMode={session.segmentMode}
                paragraphIndex={session.paragraphIndex}
                paragraphCount={paragraphCount}
                autoAdvance={session.autoAdvance}
                isAuthenticated={isAuthenticated}
                onRestart={session.restart}
                onPauseToggle={session.togglePause}
                onSegmentModeChange={session.setSegmentMode}
                onParagraphChange={session.setParagraphIndex}
                onAutoAdvanceChange={session.setAutoAdvance}
              />
            </div>

            {showKeyboard && !focusMode ? <div className="mt-8"><VirtualKeyboard currentChar={session.currentExpectedChar} /></div> : null}

            <div className="mt-8">
              <ArticleCommentsPanel
                articleId={article.id}
                articleTitle={article.title}
                isAuthenticated={isAuthenticated}
                initialComments={comments}
              />
            </div>
          </div>

          {!focusMode ? (
          <aside className="min-w-0 border-l border-border/60 pl-6 text-sm text-textMuted xl:pt-1">
            <div className="space-y-10">
              <section>
                <div className="mb-3 flex items-center gap-2 text-[11px] uppercase tracking-[0.14em]">
                  <Sparkles size={13} />
                  文章信息
                </div>
                <p className="flow-wrap-safe leading-7">{article.description}</p>
                <div className="mt-4 space-y-2">
                    <div className="flow-wrap-safe">作者 {article.author}</div>
                    <div className="flow-wrap-safe">来源 {article.source}</div>
                    <div>预计 {article.estimatedMinutes} 分钟</div>
                  </div>
                </section>

                <section>
                  <div className="mb-3 text-[11px] uppercase tracking-[0.14em]">快捷键</div>
                  <div className="space-y-2">
                    <div>Tab 重新开始</div>
                    <div>Esc 暂停 / 继续</div>
                    <div>Ctrl/Cmd + K 切换文章</div>
                  </div>
                </section>

                <section>
                  <div className="mb-3 text-[11px] uppercase tracking-[0.14em]">输入状态</div>
                  <div className="grid gap-3">
                    <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                      <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">当前状态</div>
                      <div className="mt-2 font-medium">
                        {isSavingResult ? "结果同步中" : session.isComposing ? "输入法组合中" : "输入代理待命"}
                      </div>
                    </div>
                    <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                      <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">下一字符</div>
                      <div className="flow-wrap-safe mt-2 font-medium">{session.currentExpectedChar ?? "当前段已完成"}</div>
                    </div>
                    <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                      <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">声音反馈</div>
                      <div className="mt-2 font-medium">{soundEnabled ? `键音 ${Math.round(soundVolume * 100)}%` : "键音关闭"}</div>
                    </div>
                  </div>
                </section>

                {session.lastParagraphFeedback ? (
                  <section>
                    <div className="mb-3 text-[11px] uppercase tracking-[0.14em]">段落反馈</div>
                    <div className="grid gap-3">
                      <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                        <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">最近完成</div>
                        <div className="mt-2 font-medium">第 {session.lastParagraphFeedback.paragraphIndex + 1} 段</div>
                      </div>
                      <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                        <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">正确 / 错误</div>
                        <div className="mt-2 font-medium">{session.lastParagraphFeedback.correctChars} / {session.lastParagraphFeedback.mistakeCount}</div>
                      </div>
                      <div className="rounded-[18px] border border-border/70 bg-panelStrong px-4 py-3 text-text">
                        <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">准确率</div>
                        <div className="mt-2 font-medium">{formatAccuracy(session.lastParagraphFeedback.accuracy)}</div>
                      </div>
                    </div>
                  </section>
                ) : null}
              </div>
            </aside>
          ) : null}
        </div>
      </div>

      <TestSetupOverlay
        open={mode === "test" && !testConfigured}
        paragraphCount={paragraphCount}
        paragraphIndex={session.paragraphIndex}
        onParagraphChange={session.setParagraphIndex}
        onStart={(preset) => {
          setTestConfigured(true);
          session.beginTest(preset, session.paragraphIndex);
        }}
      />

      <SearchPalette
        open={quickSwitchOpen}
        articles={articles}
        onClose={() => setQuickSwitchOpen(false)}
        onSelect={(nextArticleId) => router.push(`/practice/${nextArticleId}?mode=${mode}`)}
      />
    </main>
  );
}
