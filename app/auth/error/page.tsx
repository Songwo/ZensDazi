import { AlertTriangle, ShieldAlert } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const errorMessages: Record<string, { title: string; description: string }> = {
  Configuration: {
    title: "认证服务配置异常",
    description:
      "当前登录流程没有完成初始化。常见原因是数据库不可用、第三方 OAuth 配置错误，或回调链路配置不完整。"
  },
  OAuthSignin: {
    title: "第三方登录暂不可用",
    description: "认证服务未能正确发起 OAuth 登录请求。请稍后重试，或先使用邮箱密码登录。"
  },
  OAuthCallbackError: {
    title: "第三方登录回调失败",
    description: "第三方平台已经返回，但本地认证回调没有成功完成。请重新发起登录，或先使用邮箱密码登录。"
  },
  AccessDenied: {
    title: "登录被拒绝",
    description: "当前账号没有通过系统的登录校验。请检查账号状态，或更换其他登录方式。"
  },
  Verification: {
    title: "验证请求无效",
    description: "当前验证链接已失效或格式不正确。请重新发起一次登录或验证流程。"
  },
  MissingCSRF: {
    title: "请求校验失败",
    description: "登录请求缺少必要的安全校验信息。请返回登录页后重新发起操作。"
  }
};

export default function AuthErrorPage({
  searchParams
}: {
  searchParams?: {
    error?: string;
  };
}) {
  const errorCode = searchParams?.error ?? "Configuration";
  const content = errorMessages[errorCode] ?? errorMessages.Configuration;

  return (
    <main className="min-h-[100dvh] pb-12">
      <SiteHeader />
      <div className="page-width grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="surface p-7 md:p-9">
          <Badge className="mb-5 bg-accentSoft text-accent">Auth Error</Badge>
          <h1 className="max-w-4xl text-[clamp(2.4rem,4vw,4.8rem)] font-medium tracking-[-0.06em]">
            {content.title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-textMuted">
            {content.description}
          </p>

          <div className="mt-8 grid gap-4 md:max-w-xl">
            <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
              如果你本地看到的是数据库相关报错，请先确认 PostgreSQL 已经运行，默认地址是
              `localhost:5433`。
            </div>
            <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
              如果是 linux.do 或其他第三方登录，请检查对应的 `issuer`、`client id`、`client secret`
              和回调地址是否匹配。
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/login" size="lg">返回前台登录</ButtonLink>
            <ButtonLink href="/admin/login" variant="secondary" size="lg">返回后台登录</ButtonLink>
          </div>
        </section>

        <Card className="p-6 md:p-8">
          <CardHeader className="p-0">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <ShieldAlert size={14} />
              错误摘要
            </div>
            <CardTitle className="mt-3">认证链路没有正常完成</CardTitle>
            <CardDescription>
              这个页面替代 Auth.js 默认的白底错误页，方便你直接回到应用内继续处理。
            </CardDescription>
          </CardHeader>

          <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm text-textMuted">
            <div className="flex items-center gap-2 font-medium text-text">
              <AlertTriangle size={16} />
              错误代码
            </div>
            <p className="mt-2 leading-7">{errorCode}</p>
          </div>
        </Card>
      </div>
    </main>
  );
}
