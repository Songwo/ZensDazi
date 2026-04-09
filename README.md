# ZensDaZi

面向中文用户的文章型打字练习平台。核心不是随机字符或词组，而是以真实文章为中心进行练习与测试，兼容中文、英文和中英混排输入。

## 特性

- 基于 `Next.js 14 App Router` + `TypeScript` + `Tailwind CSS`
- 使用 `Prisma + PostgreSQL` 管理正式文章库
- 文章练习模式与文章测试模式
- 中文输入法 `compositionstart / compositionend` 兼容处理
- 当前字符、正确字符、错误字符高亮
- 全文练习 / 单段练习 / 自动段落反馈
- 限时测试、按文章完成测试、指定段落测试
- 虚拟键盘与指法提示，可收起
- 深色模式、字号调节、行高调节、专注模式
- 本地历史记录、每日目标、收藏文章、用户投稿审核
- 管理后台支持新增 / 删除 / 导入文章 / 审核投稿
- 本地 JSON 作为 seed 来源与数据库回退

## 安装

```bash
npm install
```

## 初始化数据库

第一次启动前建议执行：

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

默认开发数据库地址：

```bash
postgresql://postgres:postgres@localhost:5433/zensdazi
```

## Docker 本地启动

仓库已提供开发用容器编排：`Next.js app + PostgreSQL + Prisma migrate + seed`。

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f app db
docker compose down
```

健康检查：

```text
http://localhost:3000/api/health
http://localhost:3000/api/ready
```

## Docker 一键部署

线上部署请使用独立的生产配置：`.env.production + compose.prod.yaml`。

如果你希望“代码上传 GitHub 后，服务器拉代码并一条命令完成部署”，直接使用：

Linux / macOS:

```bash
sh docker/one-click-prod.sh
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\one-click-prod.ps1
```

完整服务器部署说明见：

```text
DEPLOY_TO_SERVER.md
```

### 1. 初始化生产配置

Linux / macOS:

```bash
sh docker/deploy.sh init-env
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\deploy.ps1 init-env
```

这一步会生成 `.env.production`。至少需要改这些值：

- `AUTH_URL`
- `POSTGRES_PASSWORD`
- `AUTH_SECRET`
- `AUTH_SUPERADMIN_USERNAME`
- `AUTH_SUPERADMIN_PASSWORD_HASH`

`POSTGRES_PASSWORD` 建议只用 URL-safe 字符，例如字母、数字、`.`、`_`、`-`，避免拼接 `DATABASE_URL` 时触发转义问题。

### 2. 生成超级管理员密码哈希

如果服务器只有 Docker、没有本地 Node，可直接用 Docker 生成：

Linux / macOS:

```bash
docker run --rm node:20-bookworm-slim node -e 'const { randomBytes, scryptSync } = require("node:crypto"); const password = process.argv[1]; const salt = randomBytes(16); const key = scryptSync(password, salt, 64); console.log("scrypt:" + salt.toString("hex") + ":" + key.toString("hex"));' 'ChangeMe-Admin-Password!'
```

Windows PowerShell:

```powershell
docker run --rm node:20-bookworm-slim node -e "const { randomBytes, scryptSync } = require('node:crypto'); const password = process.argv[1]; const salt = randomBytes(16); const key = scryptSync(password, salt, 64); console.log('scrypt:' + salt.toString('hex') + ':' + key.toString('hex'));" "ChangeMe-Admin-Password!"
```

把输出粘贴到 `.env.production` 的 `AUTH_SUPERADMIN_PASSWORD_HASH`。

### 3. 一键部署

Linux / macOS:

```bash
sh docker/deploy.sh up
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\deploy.ps1 up
```

脚本会执行：

- `docker compose --env-file .env.production -f compose.prod.yaml up -d --build --wait`
- PostgreSQL 启动
- Prisma `migrate deploy`
- 内置文章 `seed`
- Next.js 生产服务启动

### 4. 常用运维命令

Linux / macOS:

```bash
sh docker/deploy.sh ps
sh docker/deploy.sh logs
sh docker/deploy.sh down
```

Windows PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\deploy.ps1 ps
powershell -ExecutionPolicy Bypass -File .\docker\deploy.ps1 logs
powershell -ExecutionPolicy Bypass -File .\docker\deploy.ps1 down
```

## 启动

```bash
npm run dev
```

默认地址：

```bash
http://localhost:3000
```

文章管理后台：

```bash
http://localhost:3000/admin/articles
```

## 构建

```bash
npm run build
```

## 项目结构

```text
app/
  history/
  library/
  practice/[articleId]/
  results/
components/
  history/
  home/
  library/
  results/
  typing/
  ui/
data/
  articles.json
  leaderboard.ts
hooks/
  useBeforeUnload.ts
  useHydrated.ts
  useKeyboardShortcuts.ts
  useTypingSession.ts
lib/
  article-parser.ts
  articles.ts
  keyboard.ts
  metrics.ts
  persistence.ts
  typing-engine.ts
store/
  history-store.ts
  library-store.ts
  session-store.ts
  settings-store.ts
prisma/
  schema.prisma
  seed.ts
types/
  index.ts
public/
  logo-mark.svg
```

## 核心模块说明

### 1. `lib/typing-engine.ts`

负责输入变更计算：

- 以最终上屏字符串为准
- 计算增量错误数
- 当前字符推进
- 段落索引辅助

### 2. `hooks/useTypingSession.ts`

负责会话生命周期：

- 练习/测试共用状态
- 计时、暂停、重来
- 倒计时测试启动
- 未完成进度恢复
- 会话完成后生成结果 payload

### 3. `lib/metrics.ts`

负责指标计算：

- CPM
- WPM
- 准确率
- 进度
- 错误热区
- 段落表现

### 4. `lib/article-parser.ts`

负责文章解析：

- 段落拆分
- 中英字符计数
- 文章篇幅分级
- 预计练习时长估算

### 5. `store/*`

负责本地持久化状态：

- `settings-store.ts`: 主题、字号、行高、键盘、专注模式
- `history-store.ts`: 历史记录与个人最佳
- `library-store.ts`: 收藏、最近文章、自定义文章
- `session-store.ts`: 当前 UI 会话态

### 6. `lib/articles-server.ts` + `lib/prisma.ts`

负责数据库读写入口：

- 首页、文章库、练习页优先读取 PostgreSQL
- Prisma Client 单例复用
- 当数据库未初始化时回退到本地 JSON

### 7. `app/admin/articles/*`

负责最小后台：

- 新增数据库文章
- 删除数据库文章
- 一键导入内置示例文章

## 示例文章数据

内置 10 篇示例文章会通过 seed 导入 PostgreSQL，覆盖：

- 中文
- 英文
- 中英混排
- 散文 / 新闻 / 科技 / 励志 / 经典名篇 / 自定义

seed 来源位于：

```text
data/articles.json
```

## 快捷键

- `Tab`：重新开始
- `Esc`：暂停 / 继续
- `Ctrl/Cmd + K`：打开文章切换面板

## 当前版本的数据存储

- 正式文章库：PostgreSQL
- seed 来源：本地 JSON
- 历史记录：localStorage
- 设置项：localStorage
- 自定义文章：localStorage
- 未完成进度：localStorage

## 后续扩展建议

### 数据层

- 增加管理员登录与权限控制
- 增加文章草稿 / 发布状态
- 为历史记录与设置增加数据库同步
- 增加用户账号与云端同步

### 训练能力

- 错题字符专属练习集
- 更细粒度的中文标点分析
- 自定义计时方案
- 多主题风格切换

### 平台能力

- 接入排行榜服务
- 多端同步进度
- 音效 / 背景音乐开关
- iPad 横竖屏优化与 PWA 支持

## 备注

当前版本以“真能跑、结构清晰、便于继续扩展”为目标，已经接入 Prisma + PostgreSQL，并保留 localStorage 负责用户侧的历史、设置和本地自定义文章。后续如果需要用户系统、权限后台或云端排行榜，可以在现有结构上继续演进。
