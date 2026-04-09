import { redirect } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { getSuperAdminConfig } from "@/lib/superadmin-auth";

import { signInWithAdminCredentialsAction } from "@/app/auth-actions";

export default async function AdminLoginPage({
  searchParams
}: {
  searchParams: { error?: string; logout?: string; denied?: string };
}) {
  const user = await getCurrentUser();
  const superAdmin = getSuperAdminConfig();

  if (user?.role === "ADMIN") {
    redirect("/admin/articles");
  }

  const denied = Boolean(searchParams.denied && user);
  const missingCredentials = searchParams.error === "missing";
  const invalidCredentials = searchParams.error === "credentials";
  const databaseUnavailable = searchParams.error === "unavailable";
  const configError = searchParams.error === "config" || !superAdmin;

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader />
      <div className="page-width grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="surface p-7 md:p-9">
          <Badge className="mb-5 bg-accentSoft text-accent">Admin Access</Badge>
          <h1 className="max-w-3xl text-[clamp(2.4rem,4vw,4.6rem)] font-medium tracking-[-0.06em]">进入 ZensDaZi 管理后台</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-textMuted">
            后台改为独立超级管理员凭证登录。输入环境变量中配置的账号和密码，即可进入内容与用户管理中心。
          </p>
          <div className="mt-8 grid gap-4 text-sm text-textMuted md:max-w-xl">
            <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
              <div className="font-medium text-text">认证策略</div>
              <p className="mt-2 leading-7">
                使用 Auth.js `Credentials` provider 校验用户名和密码，密码以 `scrypt` 哈希形式保存在环境变量中。
              </p>
            </div>
            <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
              <div className="font-medium text-text">当前登录账号</div>
              <p className="mt-2 leading-7">
                {superAdmin ? `用户名：${superAdmin.username}` : "未检测到 AUTH_SUPERADMIN_USERNAME / AUTH_SUPERADMIN_PASSWORD_HASH 配置。"}
              </p>
            </div>
          </div>
        </section>

        <Card className="p-6 md:p-8">
          <CardHeader className="p-0">
            <CardTitle>管理员登录</CardTitle>
            <CardDescription>使用环境变量中配置的超级管理员账号登录后台。</CardDescription>
          </CardHeader>

          {searchParams.logout ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              你已退出后台登录。
            </div>
          ) : null}

          {denied ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              当前会话已登录，但没有后台权限。请直接使用超级管理员账号密码重新登录。
            </div>
          ) : null}

          {missingCredentials ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              请输入账号和密码后再提交。
            </div>
          ) : null}

          {invalidCredentials ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              账号或密码不正确，请重新输入。
            </div>
          ) : null}

          {databaseUnavailable ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              数据库暂时不可用。请先启动 PostgreSQL（默认 localhost:5433）后，再尝试后台登录。
            </div>
          ) : null}

          {configError ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
              未完成后台凭证配置。请设置 `AUTH_SUPERADMIN_USERNAME` 与 `AUTH_SUPERADMIN_PASSWORD_HASH` 后重启服务。
            </div>
          ) : null}

          <form action={signInWithAdminCredentialsAction} className="mt-6 grid gap-4">
            <label className="grid gap-2 text-sm text-textMuted">
              <span>账号</span>
              <input
                name="username"
                type="text"
                required
                autoComplete="username"
                defaultValue={superAdmin?.username ?? ""}
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>密码</span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <Button type="submit" className="mt-2 w-full justify-center" size="lg" disabled={configError}>
              <KeyRound size={16} />
              使用账号密码进入后台
            </Button>
          </form>

          <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
            <div className="flex items-center gap-2 font-medium text-text">
              <ShieldCheck size={16} />
              环境变量要求
            </div>
            <p className="mt-2 leading-7">
              建议同时配置 `AUTH_SUPERADMIN_NAME` 与 `AUTH_SUPERADMIN_EMAIL`，用于后台显示和 Prisma 用户同步。`AUTH_ADMIN_EMAILS`
              仍可继续授予普通 OAuth 账号后台角色。
            </p>
          </div>
        </Card>
      </div>
    </main>
  );
}
