"use client";

import Image from "next/image";
import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import type { UserRole } from "@prisma/client";

import { signOutAction } from "@/app/auth-actions";
import { AvatarImage } from "@/components/ui/avatar-image";
import { Button, buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/store/settings-store";

interface SiteHeaderUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  role?: UserRole;
}

export function SiteHeader({
  compact = false,
  user
}: {
  compact?: boolean;
  user?: SiteHeaderUser | null;
}) {
  const theme = useSettingsStore((state) => state.theme);
  const toggleTheme = useSettingsStore((state) => state.toggleTheme);
  const links = [
    { href: "/", label: "首页" },
    { href: "/library", label: "文章库" },
    { href: "/about", label: "关于" },
    { href: "/history", label: "练习记录" },
    ...(user ? [{ href: "/me", label: "个人中心" }] : []),
    ...(user?.role === "ADMIN" ? [{ href: "/admin", label: "后台管理" }] : [])
  ];
  const displayName = user?.name || user?.email || "已登录";
  const isAdmin = user?.role === "ADMIN";
  const roleLabel = isAdmin ? "管理员" : "普通用户";

  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-bg/92 backdrop-blur-sm">
      <div
        className={cn(
          "page-width flex items-center justify-between gap-6 py-3",
          compact && "py-2.5"
        )}
      >
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-panel">
            <Image src="/logo-mark.svg" alt="ZensDaZi" width={18} height={18} priority />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium tracking-[0.16em] text-text">ZensDaZi</div>
            <div className="hidden text-[11px] uppercase tracking-[0.14em] text-textMuted sm:block">
              Article Typing Studio
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[13px] text-textMuted transition hover:text-text"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <>
              <Link href="/me" className="hidden items-center gap-2 rounded-full border border-border/70 bg-panelStrong px-3 py-2 lg:flex">
                <AvatarImage
                  src={user.image}
                  alt={displayName}
                  fallback={displayName.slice(0, 1).toUpperCase()}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border text-[12px] font-medium",
                    isAdmin ? "border-text/16 bg-accentSoft text-text" : "border-border bg-panel text-textMuted"
                  )}
                  sizes="32px"
                />
                <div className="max-w-[220px]">
                  <div className="truncate text-[13px] text-text">{displayName}</div>
                  <div className="truncate text-[11px] uppercase tracking-[0.14em] text-textMuted">{roleLabel}</div>
                </div>
              </Link>
              <form action={signOutAction}>
                <Button variant="secondary" size="sm" type="submit">退出</Button>
              </form>
            </>
          ) : (
            <Link href="/login" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              登录
            </Link>
          )}

          <Button variant="ghost" size="sm" onClick={toggleTheme} className="shrink-0">
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
            {theme === "light" ? "深色" : "浅色"}
          </Button>
        </div>
      </div>
    </header>
  );
}
