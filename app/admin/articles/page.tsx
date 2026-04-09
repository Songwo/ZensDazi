import Link from "next/link";
import { BarChart3, Clock3, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

import {
  approveCustomArticleSubmissionAction,
  createArticleAction,
  deleteArticleAction,
  logoutAdminAction,
  rejectCustomArticleSubmissionAction,
  seedBuiltInArticlesAction
} from "./actions";

export default async function AdminArticlesPage({
  searchParams
}: {
  searchParams: {
    created?: string;
    deleted?: string;
    seeded?: string;
    approved?: string;
    rejected?: string;
  };
}) {
  const session = await requireAdmin();
  const [records, pendingSubmissions] = await Promise.all([
    prisma.articleRecord.findMany({ orderBy: [{ createdAt: "desc" }] }),
    prisma.customArticleSubmission.findMany({
      where: { status: "PENDING" },
      include: {
        user: { select: { id: true, name: true, email: true } }
      },
      orderBy: [{ createdAt: "desc" }]
    })
  ]);

  const builtInCount = records.filter((record) => record.isBuiltIn).length;
  const customCount = records.length - builtInCount;
  const totalUnits = records.reduce((sum, record) => sum + record.wordCount, 0);
  const latestRecord = records[0] ?? null;

  const messages = [
    searchParams.created ? "文章已写入数据库。" : null,
    searchParams.deleted ? "文章已删除。" : null,
    searchParams.seeded ? "内置文章已同步到数据库。" : null,
    searchParams.approved ? "投稿已通过并写入文章库。" : null,
    searchParams.rejected ? "投稿已驳回。" : null
  ].filter(Boolean);

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={session} />
      <div className="page-width grid gap-6 py-6">
        <Card className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <Badge className="mb-4 bg-accentSoft text-accent">Admin Center</Badge>
              <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">内容管理中心</h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-textMuted">
                集中管理文章录入、数据库内容与内置文章同步。后台访问权限现在由统一用户角色控制，后续用户管理与积分模块也会继续接入这里。
              </p>
            </div>
            <div className="grid gap-3 text-sm text-textMuted">
              <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-3">
                当前管理员 <span className="font-medium text-text">{session.name || session.email || session.id}</span>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/admin/users" variant="secondary">用户管理</ButtonLink>
                <ButtonLink href="/admin/cards" variant="secondary">卡密管理</ButtonLink>
                <ButtonLink href="/library" variant="secondary">返回文章库</ButtonLink>
                <ButtonLink href="/about" variant="secondary">网站介绍</ButtonLink>
                <form action={logoutAdminAction}>
                  <Button type="submit" variant="danger">退出登录</Button>
                </form>
              </div>
            </div>
          </div>

          {messages.length ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              {messages.map((message) => (
                <div key={message}>{message}</div>
              ))}
            </div>
          ) : null}
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "总文章数", value: records.length, detail: "当前数据库可用于练习与测试", icon: BarChart3 },
            { label: "内置文章", value: builtInCount, detail: "来自 data/articles.json 的同步内容", icon: Sparkles },
            { label: "自建文章", value: customCount, detail: "后台直接新增与维护", icon: ShieldCheck },
            { label: "总字/词量", value: totalUnits, detail: latestRecord ? `最近新增：${latestRecord.title}` : "暂无最新内容", icon: LockKeyhole }
          ].map((item) => (
            <Card key={item.label} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{item.label}</div>
                  <div className="mt-3 text-3xl font-medium">{item.value}</div>
                  <div className="mt-2 text-sm leading-6 text-textMuted">{item.detail}</div>
                </div>
                <div className="rounded-2xl border border-border/70 bg-panelStrong p-2.5">
                  <item.icon size={18} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        {pendingSubmissions.length ? (
          <Card className="p-5">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2">
                <Clock3 size={18} />
                待审核投稿
              </CardTitle>
              <CardDescription>共 {pendingSubmissions.length} 篇用户投稿等待审核，通过后自动写入文章库。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4">
              {pendingSubmissions.map((submission) => {
                const submitterName = submission.user.name || submission.user.email || submission.user.id;
                return (
                  <div key={submission.id} className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-xl font-semibold">{submission.title}</div>
                          <Badge>{submission.language}</Badge>
                          <Badge>{submission.category}</Badge>
                          <Badge>{submission.difficulty}</Badge>
                        </div>
                        <div className="mt-2 text-sm leading-7 text-textMuted">{submission.description}</div>
                        <div className="mt-3 text-sm text-textMuted">
                          {submission.wordCount} 字 / 词 · {submission.estimatedMinutes} 分钟 · 投稿人：{submitterName} · 提交于 {formatDateTime(submission.createdAt.toISOString())}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <form action={approveCustomArticleSubmissionAction}>
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <Button type="submit">通过</Button>
                        </form>
                        <form action={rejectCustomArticleSubmissionAction}>
                          <input type="hidden" name="submissionId" value={submission.id} />
                          <Button type="submit" variant="danger">驳回</Button>
                        </form>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ) : null}

        <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
          <div className="grid gap-6">
            <Card className="p-5">
              <CardHeader className="p-0">
                <CardTitle>新增文章</CardTitle>
                <CardDescription>支持中文、英文和中英混排文章，保存后即可出现在练习与测试页面。</CardDescription>
              </CardHeader>

              <form action={createArticleAction} className="mt-6 grid gap-4">
                <div className="grid gap-2">
                  <label className="text-sm font-medium text-textMuted">标题</label>
                  <input name="title" required className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm" />
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium text-textMuted">简介</label>
                  <input name="description" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm" defaultValue="来自数据库文章库。" />
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">语言</label>
                    <select name="language" defaultValue="zh" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm">
                      <option value="zh">中文</option>
                      <option value="en">英文</option>
                      <option value="mixed">中英混排</option>
                    </select>
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">难度</label>
                    <select name="difficulty" defaultValue="中级" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm">
                      <option value="初级">初级</option>
                      <option value="中级">中级</option>
                      <option value="高级">高级</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">分类</label>
                    <select name="category" defaultValue="自定义" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm">
                      <option value="散文">散文</option>
                      <option value="新闻">新闻</option>
                      <option value="科技">科技</option>
                      <option value="励志">励志</option>
                      <option value="经典名篇">经典名篇</option>
                      <option value="自定义">自定义</option>
                    </select>
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">作者</label>
                    <input name="author" defaultValue="后台录入" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm" />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">来源</label>
                    <input name="source" defaultValue="管理后台" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm" />
                  </div>
                  <div className="grid gap-2">
                    <label className="text-sm font-medium text-textMuted">标签</label>
                    <input name="tags" placeholder="用逗号分隔" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm" />
                  </div>
                </div>

                <div className="grid gap-2">
                  <label className="text-sm font-medium text-textMuted">正文</label>
                  <textarea name="content" required rows={12} className="rounded-[24px] border border-border bg-panelStrong px-4 py-4 text-sm leading-7" />
                </div>

                <Button type="submit">保存到数据库</Button>
              </form>
            </Card>
          </div>

          <div className="grid gap-6">
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <CardHeader className="p-0">
                  <CardTitle>快捷操作</CardTitle>
                  <CardDescription>常用内容维护入口集中在这里。</CardDescription>
                </CardHeader>
                <div className="flex flex-wrap gap-3">
                  <ButtonLink href="/admin/users" variant="secondary">查看用户</ButtonLink>
                  <ButtonLink href="/admin/cards" variant="secondary">管理卡密</ButtonLink>
                  <form action={seedBuiltInArticlesAction}>
                    <Button type="submit">导入内置示例文章</Button>
                  </form>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <ButtonLink href="/library" variant="secondary" className="justify-start">查看前台文章库</ButtonLink>
                <ButtonLink href="/history" variant="secondary" className="justify-start">查看练习记录</ButtonLink>
                <ButtonLink href="/about" variant="secondary" className="justify-start">查看网站介绍</ButtonLink>
              </div>
            </Card>

            <Card className="p-5">
              <CardHeader className="p-0">
                <CardTitle>数据库文章列表</CardTitle>
                <CardDescription>当前共 {records.length} 篇，可直接用于练习与测试。</CardDescription>
              </CardHeader>

              <div className="mt-6 grid gap-4">
                {records.length ? (
                  records.map((record) => (
                    <div key={record.id} className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-xl font-semibold">{record.title}</div>
                            {record.isBuiltIn ? <Badge>内置</Badge> : <Badge>数据库</Badge>}
                            <Badge>{record.language}</Badge>
                            <Badge>{record.category}</Badge>
                            <Badge>{record.difficulty}</Badge>
                          </div>
                          <div className="mt-2 text-sm leading-7 text-textMuted">{record.description}</div>
                          <div className="mt-3 text-sm text-textMuted">
                            {record.wordCount} 字 / 词 · {record.estimatedMinutes} 分钟 · 创建于 {formatDateTime(record.createdAt.toISOString())}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-3">
                          <Link href={`/practice/${record.id}?mode=practice`} className="inline-flex h-10 items-center rounded-full border border-border bg-panel px-4 text-sm font-medium text-text">
                            练习
                          </Link>
                          <form action={deleteArticleAction}>
                            <input type="hidden" name="id" value={record.id} />
                            <Button type="submit" variant="danger">删除</Button>
                          </form>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-[24px] border border-dashed border-border bg-panelStrong px-5 py-6 text-sm leading-7 text-textMuted">
                    数据库里还没有文章。可以先点击“导入内置示例文章”，或者在左侧直接新增一篇。
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
