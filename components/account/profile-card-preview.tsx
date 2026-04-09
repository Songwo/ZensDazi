import { ShieldCheck, Sparkles, Wallet } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { AvatarImage } from "@/components/ui/avatar-image";

function getInitial(value: string) {
  return value.slice(0, 1).toUpperCase() || "Z";
}

export function ProfileCardPreview({
  name,
  email,
  image,
  headline,
  bio,
  creditBalance,
  vipExpiresAt,
  twoFactorEnabled
}: {
  name: string;
  email: string;
  image?: string;
  headline?: string;
  bio?: string;
  creditBalance: number;
  vipExpiresAt?: string | null;
  twoFactorEnabled: boolean;
}) {
  const displayName = name || email || "ZensDaZi 用户";
  const subtitle = headline || "个人资料小卡片预览";
  const summary = bio || "完善头像、邮箱、简介和安全设置后，这里会成为你在站内的默认身份小卡片。";

  return (
    <div className="overflow-hidden rounded-[28px] border border-border/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.88),rgba(244,244,245,0.95))] p-6 text-text shadow-[0_24px_80px_rgba(20,20,20,0.08)] dark:bg-[linear-gradient(135deg,rgba(28,28,30,0.92),rgba(18,18,19,0.96))]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <AvatarImage
            src={image}
            alt={displayName}
            fallback={getInitial(displayName)}
            className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-border/70 bg-panelStrong text-xl font-semibold"
            sizes="64px"
          />
          <div>
            <div className="text-2xl font-semibold tracking-[-0.04em]">{displayName}</div>
            <div className="mt-1 text-sm text-textMuted">{email || "建议补充邮箱，方便登录与找回"}</div>
          </div>
        </div>
        <Badge>{twoFactorEnabled ? "2FA On" : "2FA Off"}</Badge>
      </div>

      <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong/90 px-4 py-4">
        <div className="text-[11px] uppercase tracking-[0.18em] text-textMuted">Profile Card</div>
        <div className="mt-2 text-lg font-medium">{subtitle}</div>
        <p className="mt-2 text-sm leading-7 text-textMuted">{summary}</p>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[20px] border border-border/70 bg-panelStrong/90 px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
            <Wallet size={13} />
            余额
          </div>
          <div className="mt-2 text-xl font-medium">{creditBalance}</div>
        </div>
        <div className="rounded-[20px] border border-border/70 bg-panelStrong/90 px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
            <Sparkles size={13} />
            会员
          </div>
          <div className="mt-2 text-sm font-medium">
            {vipExpiresAt ? `至 ${new Date(vipExpiresAt).toLocaleDateString("zh-CN")}` : "未激活"}
          </div>
        </div>
        <div className="rounded-[20px] border border-border/70 bg-panelStrong/90 px-4 py-3">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
            <ShieldCheck size={13} />
            安全
          </div>
          <div className="mt-2 text-sm font-medium">{twoFactorEnabled ? "二次验证已启用" : "建议启用二次验证"}</div>
        </div>
      </div>
    </div>
  );
}
