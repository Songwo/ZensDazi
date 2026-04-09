import { redirect } from "next/navigation";
import { Github, Mail, ShieldCheck, UserRound } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { getPublicAuthProviderAvailability } from "@/lib/auth-providers";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

import {
  registerWithPasswordAction,
  signInWithGitHubAction,
  signInWithLinuxDoAction,
  signInWithPasswordAction
} from "../auth-actions";

const errorMessages: Record<string, string> = {
  "login-missing": "请输入邮箱和密码后再登录。",
  "login-invalid": "邮箱或密码不正确。",
  "login-blocked": "当前账号已被停用，暂时无法登录。",
  "login-two-factor": "这个账号已经启用二次验证，请输入 6 位验证码。",
  "login-two-factor-invalid": "二次验证码无效，请检查后重试。",
  "service-unavailable": "数据库暂时不可用。请先启动 PostgreSQL（默认 localhost:5433）后再重试。",
  "register-missing": "注册时请至少填写邮箱和密码。",
  "register-invalid-email": "请输入有效邮箱地址。",
  "register-password-short": "密码至少需要 8 个字符。",
  "register-email-taken": "这个邮箱已经被注册或绑定，请直接登录。",
  "register-blocked": "当前邮箱对应账号不可用，无法继续注册。",
  "oauth-unavailable": "当前环境没有配置第三方登录，请先使用邮箱密码登录。"
};

type LoginPageProps = {
  searchParams?: {
    error?: string;
  };
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  const providers = getPublicAuthProviderAvailability();
  const errorMessage = searchParams?.error ? errorMessages[searchParams.error] : null;

  if (user) {
    redirect("/me");
  }

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader />
      <div className="page-width grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="surface p-7 md:p-9">
          <Badge className="mb-5 bg-accentSoft text-accent">Sign In</Badge>
          <h1 className="max-w-3xl text-[clamp(2.4rem,4vw,4.6rem)] font-medium tracking-[-0.06em]">登录 ZensDaZi，同步你的练习进度</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-textMuted">
            前台现在支持邮箱密码登录，也兼容 GitHub 与 linux.do。登录后即可进入个人中心，管理头像、邮箱、资料卡、卡密兑换和二次验证。
          </p>

          <div className="mt-8 grid gap-4 md:max-w-xl">
            {[
              "邮箱密码直登，避免前台完全依赖外部 OAuth 配置。",
              "登录后可进入个人中心维护昵称、邮箱、头像、资料简介和个人卡片。",
              "文章练习页支持评论互动，账号安全页支持二次验证与卡密兑换。"
            ].map((item) => (
              <div key={item} className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                {item}
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-5">
          {errorMessage ? (
            <Card className="p-5">
              <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
                {errorMessage}
              </div>
            </Card>
          ) : null}

          <Card className="p-6 md:p-8">
            <CardHeader className="p-0">
              <CardTitle>邮箱密码登录</CardTitle>
              <CardDescription>启用二次验证后，在登录时补充 6 位验证码。</CardDescription>
            </CardHeader>

            <form action={signInWithPasswordAction} className="mt-6 grid gap-4">
              <label className="grid gap-2 text-sm text-textMuted">
                <span>邮箱</span>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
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

              <label className="grid gap-2 text-sm text-textMuted">
                <span>二次验证码</span>
                <input
                  name="twoFactorCode"
                  type="text"
                  inputMode="numeric"
                  placeholder="未启用可留空"
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <Button type="submit" className="mt-2 w-full justify-center" size="lg">
                <Mail size={16} />
                进入个人中心
              </Button>
            </form>

            {providers.github || providers.linuxdo ? (
              <div className="mt-6 grid gap-3 border-t border-border/60 pt-6">
                {providers.github ? (
                  <form action={signInWithGitHubAction}>
                    <Button type="submit" className="w-full justify-center" size="lg">
                      <Github size={16} />
                      使用 GitHub 登录
                    </Button>
                  </form>
                ) : null}

                {providers.linuxdo ? (
                  <form action={signInWithLinuxDoAction}>
                    <Button type="submit" variant="secondary" className="w-full justify-center" size="lg">
                      <ShieldCheck size={16} />
                      使用 linux.do 登录
                    </Button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </Card>

          <Card className="p-6 md:p-8">
            <CardHeader className="p-0">
              <CardTitle>创建前台账号</CardTitle>
              <CardDescription>注册后会自动登录，并可以继续完善头像、邮箱和资料卡。</CardDescription>
            </CardHeader>

            <form action={registerWithPasswordAction} className="mt-6 grid gap-4">
              <label className="grid gap-2 text-sm text-textMuted">
                <span>昵称</span>
                <input
                  name="name"
                  type="text"
                  autoComplete="nickname"
                  placeholder="可留空，默认使用邮箱前缀"
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <label className="grid gap-2 text-sm text-textMuted">
                <span>邮箱</span>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <label className="grid gap-2 text-sm text-textMuted">
                <span>密码</span>
                <input
                  name="password"
                  type="password"
                  required
                  autoComplete="new-password"
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <Button type="submit" variant="secondary" className="mt-2 w-full justify-center" size="lg">
                <UserRound size={16} />
                注册并登录
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </main>
  );
}
