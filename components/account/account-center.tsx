"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { KeyRound, MessageSquare, ShieldCheck, Sparkles, UserRound, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  disableTwoFactorAction,
  enableTwoFactorAction,
  generateTwoFactorSecretAction,
  redeemAccessCardAction,
  uploadAvatarAction,
  updatePasswordAction,
  updateProfileAction
} from "@/app/me/actions";
import { ProfileCardPreview } from "@/components/account/profile-card-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

type AccountCenterProps = {
  snapshot: {
    user: {
      id: string;
      name: string;
      email: string;
      image: string;
      bio: string;
      headline: string;
      role: "USER" | "ADMIN";
      status: "ACTIVE" | "BLOCKED";
      twoFactorEnabled: boolean;
      pendingTwoFactorSecret: string | null;
      pendingTwoFactorUri: string | null;
      pendingTwoFactorQrDataUrl: string | null;
      creditBalance: number;
      vipExpiresAt: string | null;
      createdAt: string;
      updatedAt: string;
    };
    security: {
      hasPassword: boolean;
      providerNames: string[];
    };
    externalProfiles: {
      linuxdo: {
        profile: {
          linuxDoUserId: string | null;
          username: string | null;
          login: string | null;
          displayName: string | null;
          email: string | null;
          avatarUrl: string | null;
          localAvatarPath: string | null;
          title: string | null;
          trustLevel: number | null;
          badgeCount: number | null;
          groups: Array<{
            id: number | null;
            name: string;
            displayName: string | null;
          }>;
          website: string | null;
          bioRaw: string | null;
          profileUrl: string | null;
          active: boolean | null;
          silenced: boolean | null;
          syncedAt: string;
          avatarDownloadedAt: string | null;
        } | null;
        session: {
          providerAccountId: string | null;
          username: string | null;
          tokenExpiresAt: string | null;
          hasRefreshToken: boolean;
          status: "active" | "expired" | "reauth-required" | "signed-out";
          lastValidatedAt: string | null;
          lastSyncAt: string | null;
        } | null;
        cache: {
          profileCachePath: string | null;
          sessionCachePath: string | null;
          avatarAgeMs: number | null;
          avatarCacheFresh: boolean;
        };
        needsReauth: boolean;
      } | null;
    };
    stats: {
      typingRecordCount: number;
      commentCount: number;
      redeemedCardCount: number;
    };
    recentComments: Array<{
      id: string;
      articleId: string;
      articleTitle: string;
      content: string;
      createdAt: string;
    }>;
    recentRedemptions: Array<{
      id: string;
      redeemedAt: string;
      title: string;
      code: string;
      creditAmount: number;
      vipDays: number;
    }>;
  };
  welcome?: boolean;
};

function formatSecret(secret: string) {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

function formatCacheAge(ageMs: number | null) {
  if (ageMs === null) {
    return "未缓存";
  }

  const totalMinutes = Math.max(1, Math.round(ageMs / 60000));

  if (totalMinutes < 60) {
    return `${totalMinutes} 分钟前`;
  }

  const totalHours = Math.round(totalMinutes / 60);

  if (totalHours < 48) {
    return `${totalHours} 小时前`;
  }

  return `${Math.round(totalHours / 24)} 天前`;
}

export function AccountCenter({ snapshot, welcome }: AccountCenterProps) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(welcome ? "欢迎使用新的个人中心。" : null);
  const [isPending, startTransition] = useTransition();
  const [profileDraft, setProfileDraft] = useState({
    name: snapshot.user.name,
    email: snapshot.user.email,
    image: snapshot.user.image,
    headline: snapshot.user.headline,
    bio: snapshot.user.bio
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [accessCardCode, setAccessCardCode] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  useEffect(() => {
    setProfileDraft({
      name: snapshot.user.name,
      email: snapshot.user.email,
      image: snapshot.user.image,
      headline: snapshot.user.headline,
      bio: snapshot.user.bio
    });
  }, [snapshot.user.bio, snapshot.user.email, snapshot.user.headline, snapshot.user.image, snapshot.user.name]);

  const providerText = useMemo(
    () => (snapshot.security.providerNames.length ? snapshot.security.providerNames.join(" / ") : "仅邮箱密码"),
    [snapshot.security.providerNames]
  );
  const linuxDoProfile = snapshot.externalProfiles.linuxdo?.profile;
  const linuxDoSession = snapshot.externalProfiles.linuxdo?.session;
  const linuxDoCache = snapshot.externalProfiles.linuxdo?.cache;

  function runAction(action: () => Promise<{ ok: boolean; message: string }>) {
    startTransition(async () => {
      try {
        const result = await action();
        setNotice(result.message);

        if (result.ok) {
          router.refresh();
        }
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "操作失败，请稍后重试。");
      }
    });
  }

  return (
    <div className="page-width grid gap-8 py-8">
      <section className="grid gap-8 border-b border-border/60 pb-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <div>
          <Badge className="mb-5 bg-accentSoft text-accent">Personal Center</Badge>
          <h1 className="max-w-4xl text-[clamp(2.5rem,4vw,4.8rem)] font-medium tracking-[-0.06em]">你的账号、资料卡与安全中心</h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-textMuted">
            在这里统一管理头像、邮箱、个人简介、小卡片预览、卡密兑换与二次验证。文章评论和练习记录也会逐步汇总到这里。
          </p>

          {notice ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
              {notice}
            </div>
          ) : null}

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              { label: "练习记录", value: snapshot.stats.typingRecordCount, icon: Sparkles },
              { label: "文章评论", value: snapshot.stats.commentCount, icon: MessageSquare },
              { label: "已兑卡密", value: snapshot.stats.redeemedCardCount, icon: KeyRound },
              { label: "账户余额", value: snapshot.user.creditBalance, icon: Wallet }
            ].map((item) => (
              <Card key={item.label} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-textMuted">{item.label}</div>
                    <div className="mt-3 text-3xl font-medium">{item.value}</div>
                  </div>
                  <div className="rounded-2xl border border-border/70 bg-panelStrong p-2.5">
                    <item.icon size={18} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <ProfileCardPreview
          name={profileDraft.name}
          email={profileDraft.email}
          image={profileDraft.image}
          headline={profileDraft.headline}
          bio={profileDraft.bio}
          creditBalance={snapshot.user.creditBalance}
          vipExpiresAt={snapshot.user.vipExpiresAt}
          twoFactorEnabled={snapshot.user.twoFactorEnabled}
        />
      </section>

      {snapshot.externalProfiles.linuxdo ? (
        <section>
          <Card className="p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle>linux.do 档案缓存</CardTitle>
              <CardDescription>
                登录成功后会自动尝试抓取 OIDC `userinfo` 与公开用户资料，并把头像与资料缓存到本地。
              </CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="grid gap-4">
                <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                  <div className="font-medium text-text">会话状态</div>
                  <div className="mt-2 break-all">
                    {snapshot.externalProfiles.linuxdo.needsReauth
                      ? "需要重新登录 linux.do"
                      : linuxDoSession?.status ?? "未建立"}
                  </div>
                  {linuxDoSession?.tokenExpiresAt ? (
                    <div className="mt-2">Token 到期：{formatDateTime(linuxDoSession.tokenExpiresAt)}</div>
                  ) : null}
                  <div className="mt-2">
                    Refresh Token：{linuxDoSession?.hasRefreshToken ? "由 Auth 账号表托管" : "未提供"}
                  </div>
                  {linuxDoSession?.lastValidatedAt ? (
                    <div className="mt-2">最近校验：{formatDateTime(linuxDoSession.lastValidatedAt)}</div>
                  ) : null}
                </div>

                <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                  <div className="font-medium text-text">基础资料</div>
                  <div className="mt-2 break-all">用户名：{linuxDoProfile?.username ?? "-"}</div>
                  <div className="mt-1 break-all">用户 ID：{linuxDoProfile?.linuxDoUserId ?? "-"}</div>
                  <div className="mt-1 break-all">昵称：{linuxDoProfile?.displayName ?? "-"}</div>
                  <div className="mt-1 break-all">邮箱：{linuxDoProfile?.email ?? "-"}</div>
                  <div className="mt-1 break-all">头衔：{linuxDoProfile?.title ?? "-"}</div>
                  <div className="mt-1 break-all">
                    信任等级：{linuxDoProfile?.trustLevel ?? "-"} / Badge 数：{linuxDoProfile?.badgeCount ?? "-"}
                  </div>
                </div>
              </div>

              <div className="grid gap-4">
                <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                  <div className="font-medium text-text">头像缓存</div>
                  <div className="mt-2 break-all">远端地址：{linuxDoProfile?.avatarUrl ?? "-"}</div>
                  <div className="mt-1 break-all">本地路径：{linuxDoProfile?.localAvatarPath ?? "-"}</div>
                  <div className="mt-1">最近缓存：{formatCacheAge(linuxDoCache?.avatarAgeMs ?? null)}</div>
                  <div className="mt-1">缓存状态：{linuxDoCache?.avatarCacheFresh ? "有效" : "待刷新"}</div>
                </div>

                <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                  <div className="font-medium text-text">扩展资料</div>
                  <div className="mt-2 break-all">主页：{linuxDoProfile?.profileUrl ?? "-"}</div>
                  <div className="mt-1 break-all">个人链接：{linuxDoProfile?.website ?? "-"}</div>
                  <div className="mt-1 break-all">
                    分组：
                    {linuxDoProfile?.groups.length
                      ? linuxDoProfile.groups
                          .map((group) => group.displayName ?? group.name)
                          .join(" / ")
                      : " -"}
                  </div>
                  <div className="mt-1 break-all">Profile Cache：{linuxDoCache?.profileCachePath ?? "-"}</div>
                  <div className="mt-1 break-all">Session Cache：{linuxDoCache?.sessionCachePath ?? "-"}</div>
                </div>
              </div>
            </div>

            {linuxDoProfile?.bioRaw ? (
              <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                <div className="font-medium text-text">linux.do 简介</div>
                <div className="mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere] [word-break:break-word]">
                  {linuxDoProfile.bioRaw}
                </div>
              </div>
            ) : null}
          </Card>
        </section>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-6 md:p-7">
          <CardHeader className="p-0">
            <CardTitle className="flex items-center gap-2">
              <UserRound size={18} />
              资料设置
            </CardTitle>
            <CardDescription>编辑昵称、头像、邮箱和资料文案，右侧小卡片会实时预览。</CardDescription>
          </CardHeader>

          <div className="mt-6 grid gap-4">
            <label className="grid gap-2 text-sm text-textMuted">
              <span>昵称</span>
              <input
                value={profileDraft.name}
                onChange={(event) => setProfileDraft((state) => ({ ...state, name: event.target.value }))}
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>邮箱</span>
              <input
                type="email"
                value={profileDraft.email}
                onChange={(event) => setProfileDraft((state) => ({ ...state, email: event.target.value }))}
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>头像地址</span>
              <input
                value={profileDraft.image}
                onChange={(event) => setProfileDraft((state) => ({ ...state, image: event.target.value }))}
                placeholder="https://..."
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>上传头像</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)}
                className="rounded-2xl border border-border bg-panelStrong px-4 py-3 text-sm text-text"
              />
            </label>

            <Button
              variant="secondary"
              disabled={isPending || !avatarFile}
              onClick={() =>
                runAction(async () => {
                  if (!avatarFile) {
                    return {
                      ok: false,
                      message: "请选择头像文件。"
                    };
                  }

                  const formData = new FormData();
                  formData.set("avatar", avatarFile);
                  const result = await uploadAvatarAction(formData);

                  if (result.ok) {
                    setAvatarFile(null);
                    setProfileDraft((state) => ({
                      ...state,
                      image: result.image
                    }));
                  }

                  return result;
                })
              }
            >
              上传头像文件
            </Button>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>一句话介绍</span>
              <input
                value={profileDraft.headline}
                onChange={(event) => setProfileDraft((state) => ({ ...state, headline: event.target.value }))}
                placeholder="例如：专注中文录入与效率训练"
                className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
              />
            </label>

            <label className="grid gap-2 text-sm text-textMuted">
              <span>个人简介</span>
              <textarea
                rows={5}
                value={profileDraft.bio}
                onChange={(event) => setProfileDraft((state) => ({ ...state, bio: event.target.value }))}
                className="rounded-[24px] border border-border bg-panelStrong px-4 py-4 text-sm leading-7 text-text"
              />
            </label>

            <Button
              disabled={isPending}
              onClick={() =>
                runAction(() =>
                  updateProfileAction({
                    name: profileDraft.name,
                    email: profileDraft.email,
                    image: profileDraft.image,
                    headline: profileDraft.headline,
                    bio: profileDraft.bio
                  })
                )
              }
            >
              保存个人资料
            </Button>
          </div>
        </Card>

        <div className="grid gap-6">
          <Card className="p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck size={18} />
                安全设置
              </CardTitle>
              <CardDescription>当前登录方式：{providerText}。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4">
              <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                <div className="font-medium text-text">密码状态</div>
                <div className="mt-2">{snapshot.security.hasPassword ? "已设置本地登录密码" : "当前账号还没有本地密码，可直接在这里设置。"}</div>
              </div>

              <label className="grid gap-2 text-sm text-textMuted">
                <span>{snapshot.security.hasPassword ? "当前密码" : "可留空"}</span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <label className="grid gap-2 text-sm text-textMuted">
                <span>新密码</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <Button
                variant="secondary"
                disabled={isPending}
                onClick={() =>
                  runAction(async () => {
                    const result = await updatePasswordAction({
                      currentPassword,
                      newPassword
                    });

                    if (result.ok) {
                      setCurrentPassword("");
                      setNewPassword("");
                    }

                    return result;
                  })
                }
              >
                更新登录密码
              </Button>
            </div>

            <div className="mt-8 grid gap-4 border-t border-border/60 pt-6">
              <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                <div className="font-medium text-text">二次验证</div>
                <div className="mt-2">
                  {snapshot.user.twoFactorEnabled
                    ? "当前账号已启用 6 位动态验证码登录。"
                    : "建议开启二次验证，登录时会要求补充身份验证器验证码。"}
                </div>
              </div>

              {!snapshot.user.twoFactorEnabled ? (
                <>
                  <Button
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => runAction(() => generateTwoFactorSecretAction())}
                  >
                    生成二次验证密钥
                  </Button>

                  {snapshot.user.pendingTwoFactorSecret ? (
                    <div className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                      <div className="font-medium text-text">把下面的密钥录入你的身份验证器</div>
                      {snapshot.user.pendingTwoFactorQrDataUrl ? (
                        <div className="mt-4 flex justify-center rounded-[20px] border border-border/70 bg-panel p-4">
                          <Image
                            src={snapshot.user.pendingTwoFactorQrDataUrl}
                            alt="二次验证二维码"
                            width={192}
                            height={192}
                            unoptimized
                            className="h-48 w-48"
                          />
                        </div>
                      ) : null}
                      <div className="mt-3 font-mono text-text">{formatSecret(snapshot.user.pendingTwoFactorSecret)}</div>
                      <div className="mt-3 break-all text-[12px] leading-6">
                        {snapshot.user.pendingTwoFactorUri}
                      </div>
                    </div>
                  ) : null}

                  <label className="grid gap-2 text-sm text-textMuted">
                    <span>6 位验证码</span>
                    <input
                      value={twoFactorCode}
                      onChange={(event) => setTwoFactorCode(event.target.value)}
                      inputMode="numeric"
                      className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                    />
                  </label>

                  <Button
                    disabled={isPending}
                    onClick={() =>
                      runAction(async () => {
                        const result = await enableTwoFactorAction({ code: twoFactorCode });
                        if (result.ok) {
                          setTwoFactorCode("");
                        }
                        return result;
                      })
                    }
                  >
                    启用二次验证
                  </Button>
                </>
              ) : (
                <>
                  <label className="grid gap-2 text-sm text-textMuted">
                    <span>输入当前验证码以关闭</span>
                    <input
                      value={twoFactorCode}
                      onChange={(event) => setTwoFactorCode(event.target.value)}
                      inputMode="numeric"
                      className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                    />
                  </label>

                  <Button
                    variant="secondary"
                    disabled={isPending}
                    onClick={() =>
                      runAction(async () => {
                        const result = await disableTwoFactorAction({ code: twoFactorCode });
                        if (result.ok) {
                          setTwoFactorCode("");
                        }
                        return result;
                      })
                    }
                  >
                    关闭二次验证
                  </Button>
                </>
              )}
            </div>
          </Card>

          <Card className="p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle className="flex items-center gap-2">
                <KeyRound size={18} />
                卡密兑换
              </CardTitle>
              <CardDescription>支持余额和会员时长的卡密发放。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4">
              <label className="grid gap-2 text-sm text-textMuted">
                <span>输入卡密</span>
                <input
                  value={accessCardCode}
                  onChange={(event) => setAccessCardCode(event.target.value)}
                  placeholder="ZDXXXX-XXXX-XXXX"
                  className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text"
                />
              </label>

              <Button
                disabled={isPending}
                onClick={() =>
                  runAction(async () => {
                    const result = await redeemAccessCardAction({ code: accessCardCode });
                    if (result.ok) {
                      setAccessCardCode("");
                    }
                    return result;
                  })
                }
              >
                立即兑换
              </Button>
            </div>
          </Card>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="p-6 md:p-7">
          <CardHeader className="p-0">
            <CardTitle>最近评论</CardTitle>
            <CardDescription>你在文章练习页留下的最新评论会显示在这里。</CardDescription>
          </CardHeader>

          <div className="mt-6 grid gap-4">
            {snapshot.recentComments.length ? (
              snapshot.recentComments.map((comment) => (
                <div key={comment.id} className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link href={`/practice/${comment.articleId}?mode=practice`} className="font-medium text-text transition hover:text-textMuted">
                      {comment.articleTitle}
                    </Link>
                    <span className="text-sm text-textMuted">{formatDateTime(comment.createdAt)}</span>
                  </div>
                  <div className="mt-2 text-sm leading-7 text-textMuted">{comment.content}</div>
                </div>
              ))
            ) : (
              <div className="rounded-[22px] border border-dashed border-border bg-panelStrong px-4 py-5 text-sm leading-7 text-textMuted">
                你还没有评论记录。进入任意文章练习页后，可以在底部评论区参与互动。
              </div>
            )}
          </div>
        </Card>

        <Card className="p-6 md:p-7">
          <CardHeader className="p-0">
            <CardTitle>最近兑换</CardTitle>
            <CardDescription>查看卡密到账记录与会员生效情况。</CardDescription>
          </CardHeader>

          <div className="mt-6 grid gap-4">
            {snapshot.recentRedemptions.length ? (
              snapshot.recentRedemptions.map((item) => (
                <div key={item.id} className="rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="font-medium text-text">{item.title}</div>
                    <span className="text-sm text-textMuted">{formatDateTime(item.redeemedAt)}</span>
                  </div>
                  <div className="mt-2 text-sm leading-7 text-textMuted">
                    {item.code} · 余额 +{item.creditAmount}
                    {item.vipDays ? ` · 会员 +${item.vipDays} 天` : ""}
                  </div>
                </div>
              ))
            ) : (
              <div className="rounded-[22px] border border-dashed border-border bg-panelStrong px-4 py-5 text-sm leading-7 text-textMuted">
                还没有卡密兑换记录。后台创建卡密后，可以在上面的入口直接兑换。
              </div>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
