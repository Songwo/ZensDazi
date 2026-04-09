import { KeyRound, ShieldCheck, Sparkles, Wallet } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

import { createAccessCardAction, toggleAccessCardAction } from "./actions";

export default async function AdminCardsPage({
  searchParams
}: {
  searchParams: { created?: string; toggled?: string; error?: string };
}) {
  const session = await requireAdmin();
  const cards = await prisma.accessCard.findMany({
    include: {
      creator: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    orderBy: [{ createdAt: "desc" }]
  });

  const totalBalance = cards.reduce((sum, card) => sum + card.creditAmount * card.redeemedCount, 0);
  const activeCount = cards.filter((card) => card.isActive).length;
  const totalRedeemed = cards.reduce((sum, card) => sum + card.redeemedCount, 0);
  const message = searchParams.error
    ? decodeURIComponent(searchParams.error)
    : searchParams.created
      ? "卡密已创建。"
      : searchParams.toggled
        ? "卡密状态已更新。"
        : null;

  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={session} />
      <div className="page-width grid gap-6 py-6">
        <Card className="p-6 md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <Badge className="mb-4 bg-accentSoft text-accent">Admin Cards</Badge>
              <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">卡密管理</h1>
              <p className="mt-4 max-w-3xl text-base leading-8 text-textMuted">
                创建前台可兑换的余额卡、会员卡或混合卡密。用户在个人中心兑换后，会即时更新到账户余额与会员时长。
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/admin/articles" variant="secondary">文章管理</ButtonLink>
              <ButtonLink href="/admin/users" variant="secondary">用户管理</ButtonLink>
            </div>
          </div>

          {message ? (
            <div className="mt-6 rounded-[22px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
              {message}
            </div>
          ) : null}
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "卡密总数", value: cards.length, detail: "当前后台已创建的卡密数量", icon: KeyRound },
            { label: "启用中", value: activeCount, detail: "仍可继续兑换的卡密数量", icon: ShieldCheck },
            { label: "累计兑换", value: totalRedeemed, detail: "所有卡密已完成的兑换次数", icon: Sparkles },
            { label: "累计发放", value: totalBalance, detail: "已经通过卡密发放的余额点数", icon: Wallet }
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

        <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
          <Card className="p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle>创建卡密</CardTitle>
              <CardDescription>编码留空会自动生成，余额与会员天数可同时生效。</CardDescription>
            </CardHeader>

            <form action={createAccessCardAction} className="mt-6 grid gap-4">
              <input name="title" required placeholder="例如：新用户礼包" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
              <input name="description" placeholder="可选说明" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
              <input name="customCode" placeholder="自定义编码，可留空自动生成" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
              <div className="grid gap-4 md:grid-cols-2">
                <input name="creditAmount" type="number" min="0" defaultValue="0" placeholder="余额点数" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
                <input name="vipDays" type="number" min="0" defaultValue="0" placeholder="会员天数" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <input name="maxRedemptions" type="number" min="1" defaultValue="1" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
                <input name="expiresAt" type="datetime-local" className="h-11 rounded-2xl border border-border bg-panelStrong px-4 text-sm text-text" />
              </div>
              <Button type="submit">创建卡密</Button>
            </form>
          </Card>

          <Card className="p-6 md:p-7">
            <CardHeader className="p-0">
              <CardTitle>卡密列表</CardTitle>
              <CardDescription>支持启用或停用，方便控制发放节奏。</CardDescription>
            </CardHeader>

            <div className="mt-6 grid gap-4">
              {cards.length ? (
                cards.map((card) => (
                  <div key={card.id} className="rounded-[24px] border border-border/70 bg-panelStrong px-5 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="text-xl font-semibold">{card.title}</div>
                          <Badge>{card.isActive ? "启用中" : "已停用"}</Badge>
                          {card.vipDays ? <Badge>会员 +{card.vipDays} 天</Badge> : null}
                          {card.creditAmount ? <Badge>余额 +{card.creditAmount}</Badge> : null}
                        </div>
                        <div className="mt-2 font-mono text-sm text-text">{card.code}</div>
                        <div className="mt-2 text-sm leading-7 text-textMuted">{card.description || "无描述"}</div>
                        <div className="mt-3 text-sm text-textMuted">
                          已兑换 {card.redeemedCount} / {card.maxRedemptions}
                          {card.expiresAt ? ` · 到期 ${formatDateTime(card.expiresAt.toISOString())}` : " · 永不过期"}
                          {card.creator ? ` · 创建人 ${card.creator.name || card.creator.email || card.creator.id}` : ""}
                        </div>
                      </div>
                      <form action={toggleAccessCardAction}>
                        <input type="hidden" name="cardId" value={card.id} />
                        <input type="hidden" name="nextState" value={card.isActive ? "0" : "1"} />
                        <Button type="submit" variant="secondary">{card.isActive ? "停用" : "启用"}</Button>
                      </form>
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-[24px] border border-dashed border-border bg-panelStrong px-5 py-6 text-sm leading-7 text-textMuted">
                  还没有卡密。先在左侧创建第一张前台兑换卡。
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}
