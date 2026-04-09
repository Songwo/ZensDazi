import Link from "next/link";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";

export default async function NotFound() {
  const user = await getCurrentUser();
  return (
    <main className="min-h-[100dvh] pb-10">
      <SiteHeader user={user} />
      <div className="mx-auto flex min-h-[70dvh] w-full max-w-4xl items-center px-5 md:px-8">
        <Card className="w-full p-8 md:p-10">
          <CardHeader>
            <CardTitle>页面不存在</CardTitle>
            <CardDescription>
              当前页面可能已经被移动，或者你访问的是一个尚未创建的文章练习链接。
            </CardDescription>
          </CardHeader>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/library"
              className="inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-medium text-white shadow-[0_16px_32px_rgba(46,108,78,0.22)] transition hover:bg-accent/90"
            >
              前往文章库
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-panelStrong px-5 text-sm font-medium text-text transition hover:bg-accentSoft/70"
            >
              返回首页
            </Link>
          </div>
        </Card>
      </div>
    </main>
  );
}
