import type { Metadata } from "next";

import "@/app/globals.css";
import { PageShell } from "@/components/motion/page-shell";
import { ThemeSync } from "@/components/theme-sync";

export const metadata: Metadata = {
  title: "ZensDaZi | 文章打字练习平台",
  description: "面向中文用户的文章型打字练习与测试平台，支持中文、英文和中英混排。"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-[100dvh] bg-bg text-text antialiased">
        <ThemeSync />
        <PageShell>{children}</PageShell>
      </body>
    </html>
  );
}
