"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CheckCircle2, Clock3, FileText, FileUp, Plus, ShieldAlert } from "lucide-react";
import type { CustomArticleSubmissionStatus } from "@prisma/client";

import { submitCustomArticleAction } from "@/app/library/actions";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils";
import type { ArticleCategory, ArticleDifficulty, ArticleLanguage } from "@/types";

const defaultContent = `在这里粘贴你自己的文章内容。\n\n支持 txt / markdown 文本导入。系统会将空行解析为段落，方便进行单段练习与全文练习。`;

interface SubmissionItem {
  id: string;
  title: string;
  description: string;
  language: string;
  difficulty: string;
  status: CustomArticleSubmissionStatus;
  estimatedMinutes: number;
  wordCount: number;
  createdAt: string | Date;
}

function statusMeta(status: CustomArticleSubmissionStatus) {
  switch (status) {
    case "APPROVED":
      return {
        label: "已通过",
        icon: CheckCircle2,
        className: "border-text/12 bg-accentSoft text-text"
      };
    case "REJECTED":
      return {
        label: "已驳回",
        icon: ShieldAlert,
        className: "border-border/70 bg-panel text-textMuted"
      };
    default:
      return {
        label: "待审核",
        icon: Clock3,
        className: "border-border/70 bg-panel text-textMuted"
      };
  }
}

export function CustomArticlePanel({
  isAuthenticated = false,
  initialSubmissions = []
}: {
  isAuthenticated?: boolean;
  initialSubmissions?: SubmissionItem[];
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("我的自定义文章");
  const [author, setAuthor] = useState("本地导入");
  const [description, setDescription] = useState("来自本地粘贴或 txt / markdown 文件。");
  const [content, setContent] = useState(defaultContent);
  const [language, setLanguage] = useState<ArticleLanguage>("zh");
  const [category, setCategory] = useState<ArticleCategory>("自定义");
  const [difficulty, setDifficulty] = useState<ArticleDifficulty>("中级");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setSubmissions(initialSubmissions);
  }, [initialSubmissions]);

  const trimmedContentLength = useMemo(() => content.replace(/\s/g, "").length, [content]);
  const canSubmit = useMemo(() => title.trim().length > 1 && trimmedContentLength >= 20 && content.trim().length >= 60, [content, title, trimmedContentLength]);
  const summary = useMemo(
    () => ({
      pending: submissions.filter((item) => item.status === "PENDING").length,
      approved: submissions.filter((item) => item.status === "APPROVED").length,
      rejected: submissions.filter((item) => item.status === "REJECTED").length
    }),
    [submissions]
  );

  const resetForm = () => {
    setTitle("我的自定义文章");
    setAuthor("本地导入");
    setDescription("来自本地粘贴或 txt / markdown 文件。");
    setContent(defaultContent);
    setLanguage("zh");
    setCategory("自定义");
    setDifficulty("中级");
    setSubmitError(null);
  };

  const handleImportFile = async (file?: File | null) => {
    if (!file) {
      return;
    }

    const text = await file.text();
    const strippedName = file.name.replace(/\.(txt|md)$/i, "");
    setTitle(strippedName || "导入文章");
    setDescription(`从 ${file.name} 导入。`);
    setContent(text);
  };

  const handleSubmit = () => {
    if (!isAuthenticated) {
      setSubmitError("请先登录，再提交文章审核。");
      return;
    }

    if (!canSubmit) {
      setSubmitError("标题和正文内容不能为空，正文至少需要 60 个字符。");
      return;
    }

    setSubmitError(null);

    startTransition(async () => {
      try {
        const result = await submitCustomArticleAction({
          title,
          author,
          description,
          content,
          difficulty,
          language,
          category
        });

        setSubmissions((current) => [
          {
            id: result.id,
            title,
            description,
            language,
            difficulty,
            status: result.status,
            estimatedMinutes: Math.max(1, Math.ceil(trimmedContentLength / 220)),
            wordCount: trimmedContentLength,
            createdAt: new Date().toISOString()
          },
          ...current
        ]);
        resetForm();
        setIsOpen(false);
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : "提交失败，请稍后重试。");
      }
    });
  };

  return (
    <section className="grid gap-6">
      <Card className="p-5 md:p-6">
        <CardHeader className="p-0">
          <CardTitle className="text-lg font-medium">自定义文章</CardTitle>
          <CardDescription>
            不再直接写入练习库。现在提交后会进入审核队列，管理员通过后才会出现在正式文章库。
          </CardDescription>
        </CardHeader>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
            <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">待审核</div>
            <div className="mt-3 text-2xl font-medium text-text">{summary.pending}</div>
          </div>
          <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
            <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">已通过</div>
            <div className="mt-3 text-2xl font-medium text-text">{summary.approved}</div>
          </div>
          <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
            <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">已驳回</div>
            <div className="mt-3 text-2xl font-medium text-text">{summary.rejected}</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="sm" className="h-11 px-5" onClick={() => setIsOpen(true)}>
            <Plus size={14} />
            新建自定义文章
          </Button>
          {!isAuthenticated ? (
            <div className="flex items-center rounded-full border border-border/70 bg-panelStrong px-4 text-sm text-textMuted">
              登录后可提交审核
            </div>
          ) : null}
        </div>
      </Card>

      <Card className="p-5 md:p-6">
        <CardHeader className="p-0">
          <CardTitle className="text-lg font-medium">我的投稿</CardTitle>
          <CardDescription>这里显示你最近提交的自定义文章及审核状态。</CardDescription>
        </CardHeader>

        <div className="mt-6 grid gap-3">
          {submissions.length ? (
            submissions.map((article) => {
              const meta = statusMeta(article.status);
              const StatusIcon = meta.icon;

              return (
                <div key={article.id} className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="truncate text-base font-medium text-text">{article.title}</div>
                        <div className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] ${meta.className}`}>
                          <StatusIcon size={12} />
                          {meta.label}
                        </div>
                      </div>
                      <div className="mt-2 text-sm leading-6 text-textMuted">{article.description}</div>
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-textMuted">
                        <span>{article.language}</span>
                        <span>{article.difficulty}</span>
                        <span>{article.wordCount} 字 / 词</span>
                        <span>{article.estimatedMinutes} 分钟</span>
                        <span>提交于 {formatDateTime(new Date(article.createdAt).toISOString())}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="rounded-[22px] border border-dashed border-border/70 bg-panelStrong px-4 py-6 text-sm leading-7 text-textMuted">
              还没有投稿记录。点击上方“新建自定义文章”即可提交审核。
            </div>
          )}
        </div>
      </Card>

      <Dialog
        open={isOpen}
        onClose={() => {
          if (isPending) {
            return;
          }

          setIsOpen(false);
        }}
        title="提交自定义文章审核"
        description="管理员审核通过后，文章才会进入正式文章库。"
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" size="sm" className="h-11 px-5" onClick={() => setIsOpen(false)} disabled={isPending}>
              取消
            </Button>
            <Button size="sm" className="h-11 px-5" onClick={handleSubmit} disabled={!canSubmit || isPending}>
              <FileText size={14} />
              {isPending ? "提交中..." : "提交审核"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-5">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">正文编辑器</div>
            <div className="shrink-0 text-xs text-textMuted">{content.trim().length} 字符</div>
          </div>

          <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
            <div className="grid gap-5">
              <div className="rounded-[24px] border border-border/70 bg-panelStrong p-4 md:p-5">
                <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">基础信息</div>
                <div className="mt-4 grid gap-4">
                  <div className="grid gap-2">
                    <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">标题</label>
                    <input
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text placeholder:text-textMuted"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                    <div className="grid gap-2">
                      <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">作者</label>
                      <input
                        value={author}
                        onChange={(event) => setAuthor(event.target.value)}
                        className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text placeholder:text-textMuted"
                      />
                    </div>
                    <div className="grid gap-2">
                      <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">简介</label>
                      <input
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text placeholder:text-textMuted"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-border/70 bg-panelStrong p-4 md:p-5">
                <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">练习参数</div>
                <div className="mt-4 grid gap-4">
                  <div className="grid gap-2">
                    <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">语言</label>
                    <select
                      value={language}
                      onChange={(event) => setLanguage(event.target.value as ArticleLanguage)}
                      className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text"
                    >
                      <option value="zh">中文</option>
                      <option value="en">英文</option>
                      <option value="mixed">中英混排</option>
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">难度</label>
                    <select
                      value={difficulty}
                      onChange={(event) => setDifficulty(event.target.value as ArticleDifficulty)}
                      className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text"
                    >
                      <option value="初级">初级</option>
                      <option value="中级">中级</option>
                      <option value="高级">高级</option>
                    </select>
                  </div>

                  <div className="grid gap-2">
                    <label className="text-[12px] uppercase tracking-[0.14em] text-textMuted">分类</label>
                    <select
                      value={category}
                      onChange={(event) => setCategory(event.target.value as ArticleCategory)}
                      className="h-11 w-full min-w-0 rounded-full border border-border bg-panel px-4 text-sm text-text"
                    >
                      <option value="散文">散文</option>
                      <option value="新闻">新闻</option>
                      <option value="科技">科技</option>
                      <option value="励志">励志</option>
                      <option value="经典名篇">经典名篇</option>
                      <option value="自定义">自定义</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-border/70 bg-panelStrong p-4 md:p-5">
                <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">导入</div>
                <div className="mt-4 grid gap-3">
                  <Button variant="secondary" size="sm" className="h-11 w-full justify-center" onClick={() => fileRef.current?.click()}>
                    <FileUp size={14} />
                    导入 txt / md
                  </Button>
                </div>
              </div>
            </div>

            <div className="grid gap-3 rounded-[24px] border border-border/70 bg-panelStrong p-4 md:p-5">
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                rows={16}
                className="w-full min-w-0 min-h-[420px] rounded-[22px] border border-border bg-panel px-4 py-4 text-sm leading-7 text-text placeholder:text-textMuted"
              />
              <div className="text-xs leading-6 text-textMuted">
                支持直接粘贴真实文章，也支持导入 txt / markdown。空行会自动作为段落分隔。
              </div>
              {submitError ? <div className="text-sm text-textMuted">{submitError}</div> : null}
            </div>
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,text/plain,text/markdown"
          className="hidden"
          onChange={(event) => {
            void handleImportFile(event.target.files?.[0]);
          }}
        />
      </Dialog>
    </section>
  );
}
