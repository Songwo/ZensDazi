import { Compass, Keyboard, LibraryBig, LineChart, Sparkles, Workflow } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";

const highlights = [
  {
    title: "真实文章训练",
    detail: "不是随机词拼接，而是围绕真实文章建立输入节奏，覆盖中文、英文和中英混排。",
    icon: LibraryBig
  },
  {
    title: "兼容中文输入法",
    detail: "针对 IME composition 做了处理，按最终上屏字符统计，更贴近日常录入体验。",
    icon: Keyboard
  },
  {
    title: "练习与测试并行",
    detail: "既能沉浸式练习整篇文章，也能切换测试模式看速度、准确率和完成度。",
    icon: LineChart
  }
];

const steps = [
  "先在文章库里按语言、分类、难度和篇幅筛选适合的文章。",
  "进入练习页后，按段落或全文进行输入，观察当前字符、当前段和输入状态提示。",
  "完成后查看结果和历史记录，持续对比速度、准确率、错误数与日常练习量。"
];

export default async function AboutPage() {
  const user = await getCurrentUser();

  return (
    <main className="min-h-[100dvh] pb-12">
      <SiteHeader user={user} />
      <div className="page-width grid gap-8 py-8">
        <section className="grid gap-8 border-b border-border/60 pb-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
          <div>
            <Badge className="mb-5">About ZensDaZi</Badge>
            <h1 className="max-w-5xl text-[clamp(2.6rem,4.8vw,5.4rem)] font-medium tracking-[-0.07em]">
              一个更接近真实录入场景的文章打字练习网站。
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-textMuted md:text-lg">
              ZensDaZi 希望把“打字练习”从机械、碎片化的随机词输入，重新带回到真实内容输入场景。
              你面对的是完整文章、自然段落、真实标点和中英混排节奏，因此训练的不只是手速，更是持续输入时的专注、稳定和语言切换能力。
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/library" size="lg">去文章库开始练习</ButtonLink>
              <ButtonLink href="/admin" variant="secondary" size="lg">进入管理后台</ButtonLink>
            </div>
          </div>

          <Card className="p-6 md:p-7">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <Compass size={14} />
              网站定位
            </div>
            <div className="mt-4 space-y-4 text-sm leading-7 text-textMuted">
              <p>适合想提升中文录入、英文输入、混排处理、日常办公录入效率的人。</p>
              <p>它不是比赛型单词冲刺工具，而是围绕更真实的文章阅读与录入节奏设计。</p>
              <p>如果你平时会写文档、做内容编辑、整理资料或进行中英文切换输入，这类训练会更贴近实际使用场景。</p>
            </div>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {highlights.map((item) => (
            <Card key={item.title} className="p-6">
              <div className="rounded-2xl border border-border/70 bg-panelStrong p-2.5 w-fit">
                <item.icon size={18} />
              </div>
              <div className="mt-5 text-xl font-medium">{item.title}</div>
              <div className="mt-3 text-sm leading-7 text-textMuted">{item.detail}</div>
            </Card>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <Card className="p-6 md:p-7">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <Workflow size={14} />
              使用方式
            </div>
            <div className="mt-5 grid gap-4">
              {steps.map((step, index) => (
                <div key={step} className="rounded-[20px] border border-border/70 bg-panelStrong px-4 py-4 text-sm leading-7 text-textMuted">
                  <div className="mb-2 text-text">0{index + 1}</div>
                  {step}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 md:p-7">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-textMuted">
              <Sparkles size={14} />
              为什么这个网站更适合长期练习
            </div>
            <div className="mt-5 space-y-4 text-sm leading-7 text-textMuted">
              <p>随机词训练适合短时间冲速度，但不一定能反映真实输入环境里的节奏切换、标点处理和长段落稳定性。</p>
              <p>ZensDaZi 强调完整文章输入，让你练到的是更接近工作、学习和写作场景中的持续录入能力。</p>
              <p>同时配合历史记录、测试模式、虚拟键盘提示和打字状态反馈，可以更清晰地知道自己的问题到底出在速度、错误率，还是节奏控制上。</p>
            </div>
          </Card>
        </section>
      </div>
    </main>
  );
}
