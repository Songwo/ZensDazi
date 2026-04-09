import { ShieldCheck, UserRound, Users, Zap } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime, formatNumber } from "@/lib/utils";

import { logoutAdminAction } from "../articles/actions";

export default async function AdminUsersPage() {
  const session = await requireAdmin();
  const users = await prisma.user.findMany({
    include: {
      accounts: {
        orderBy: [{ createdAt: "desc" }]
      },
      sessions: {
        where: {
          expires: {
            gt: new Date()
          }
        },
        orderBy: [{ expires: "desc" }]
      }
    },
    orderBy: [{ createdAt: "desc" }]
  });

  const adminCount = users.filter((user) => user.role === "ADMIN").length;
  const blockedCount = users.filter((user) => user.status === "BLOCKED").length;
  const activeSessionCount = users.reduce((sum, user) => sum + user.sessions.length, 0);
  const providerCount = new Set(users.flatMap((user) => user.accounts.map((account) => account.provider))).size;

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={session} />
      <div className="page-width grid gap-6 py-6">
        <Card className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <Badge className="mb-4 bg-accentSoft text-accent">Admin Users</Badge>
              <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">用户管理</h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-textMuted">
                这里先提供第一版平台用户视图：查看用户身份、登录来源、角色、状态、注册时间和当前活跃会话，为后续封禁、积分和学习进度管理打基础。
              </p>
            </div>
            <div className="grid gap-3 text-sm text-textMuted">
              <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-3">
                当前管理员 <span className="font-medium text-text">{session.name || session.email || session.id}</span>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/admin/articles" variant="secondary">文章管理</ButtonLink>
                <ButtonLink href="/admin/cards" variant="secondary">卡密管理</ButtonLink>
                <ButtonLink href="/library" variant="secondary">前台文章库</ButtonLink>
                <form action={logoutAdminAction}>
                  <Button type="submit" variant="danger">退出登录</Button>
                </form>
              </div>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "总用户数", value: users.length, detail: "已进入统一账号体系的平台注册用户", icon: Users },
            { label: "管理员", value: adminCount, detail: "具有后台访问权限的账号数量", icon: ShieldCheck },
            { label: "封禁账号", value: blockedCount, detail: "当前被停用或拦截登录的用户数量", icon: UserRound },
            { label: "活跃会话", value: activeSessionCount, detail: `已接入 ${providerCount} 种登录来源`, icon: Zap }
          ].map((item) => (
            <Card key={item.label} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{item.label}</div>
                  <div className="mt-3 text-3xl font-medium">{formatNumber(item.value)}</div>
                  <div className="mt-2 text-sm leading-6 text-textMuted">{item.detail}</div>
                </div>
                <div className="rounded-2xl border border-border/70 bg-panelStrong p-2.5">
                  <item.icon size={18} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <CardHeader className="p-0">
              <CardTitle>平台用户列表</CardTitle>
              <CardDescription>展示角色、状态、登录来源、注册时间与当前在线会话概况。</CardDescription>
            </CardHeader>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/admin/articles" variant="secondary">内容管理</ButtonLink>
              <ButtonLink href="/admin/cards" variant="secondary">卡密管理</ButtonLink>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            {users.length ? (
              users.map((user) => {
                const providerNames = [...new Set(user.accounts.map((account) => account.provider))];
                const displayName = user.name || user.email || user.id;
                const latestProvider = providerNames[0] ?? "未绑定";
                const latestSession = user.sessions[0] ?? null;

                return (
                  <div key={user.id} className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-xl font-semibold">{displayName}</div>
                          <Badge>{user.role}</Badge>
                          <Badge>{user.status}</Badge>
                          <Badge>{latestProvider}</Badge>
                          <Badge>{user.sessions.length ? `在线 ${user.sessions.length}` : "离线"}</Badge>
                        </div>

                        <div className="mt-2 text-sm leading-7 text-textMuted">
                          {user.email || "未提供邮箱"}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-textMuted">
                          <span>注册于 {formatDateTime(user.createdAt.toISOString())}</span>
                          <span>最近资料更新 {formatDateTime(user.updatedAt.toISOString())}</span>
                          <span>绑定账号 {user.accounts.length}</span>
                          <span>有效会话 {user.sessions.length}</span>
                        </div>

                        <div className="mt-3 text-sm text-textMuted">
                          登录来源：{providerNames.length ? providerNames.join(" / ") : "暂无"}
                          {latestSession ? ` · 最近会话到期 ${formatDateTime(latestSession.expires.toISOString())}` : ""}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-[24px] border border-dashed border-border bg-panelStrong px-5 py-6 text-sm leading-7 text-textMuted">
                目前还没有用户数据。等数据库连通并完成 OAuth 登录后，这里就会显示 GitHub / linux.do 登录用户。
              </div>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
