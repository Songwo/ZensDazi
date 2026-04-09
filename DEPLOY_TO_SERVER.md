# ZensDaZi Server Deployment

这套部署流程面向“代码先传到 GitHub，再在服务器上一条命令部署”的场景。

## 1. 上传到 GitHub

如果你本地仓库还没初始化：

```bash
git init
git add .
git commit -m "chore: prepare production deployment"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

如果你已经有 GitHub 仓库：

```bash
git add .
git commit -m "chore: add one-click docker deployment"
git push
```

## 2. 服务器准备

服务器至少需要：

- Git
- Docker
- Docker Compose Plugin
- Python 3

Ubuntu / Debian 示例：

```bash
sudo apt update
sudo apt install -y git python3 curl
sudo apt install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
```

重新登录一次 shell，让 `docker` 免 sudo 生效。

## 3. 拉代码到服务器

```bash
git clone <your-github-repo-url> zensdazi
cd zensdazi
```

## 4. 一键部署

Linux / macOS 服务器：

```bash
sh docker/one-click-prod.sh
```

如果你要显式指定公网域名和管理员信息：

```bash
DEPLOY_AUTH_URL="https://your-domain.com" \
DEPLOY_BRANCH="main" \
DEPLOY_SUPERADMIN_USERNAME="superadmin" \
DEPLOY_SUPERADMIN_PASSWORD="ChangeMe-Strong-Password!" \
sh docker/one-click-prod.sh
```

Windows PowerShell：

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\one-click-prod.ps1
```

或：

```powershell
powershell -ExecutionPolicy Bypass -File .\docker\one-click-prod.ps1 `
  -DeployAuthUrl "https://your-domain.com" `
  -DeployBranch "main" `
  -DeploySuperadminUsername "superadmin" `
  -DeploySuperadminPassword "ChangeMe-Strong-Password!"
```

## 5. 脚本会做什么

`docker/one-click-prod.sh` 和 `docker/one-click-prod.ps1` 会自动：

1. 检查服务器依赖
2. 如果当前目录是 Git 仓库，自动 `git fetch + git pull --ff-only`
3. 如果 `.env.production` 不存在，从 `.env.production.example` 生成
4. 自动生成：
   - `POSTGRES_PASSWORD`
   - `AUTH_SECRET`
   - `AUTH_SUPERADMIN_PASSWORD_HASH`
5. 自动补齐：
   - `AUTH_SUPERADMIN_USERNAME`
   - `AUTH_SUPERADMIN_NAME`
   - `AUTH_SUPERADMIN_EMAIL`
6. 自动启动：
   - PostgreSQL
   - Next.js app
   - Prisma migrate deploy
   - seed
7. 最后检查 `/api/ready`

## 6. 首次部署后要检查

```bash
docker compose --env-file .env.production -f compose.prod.yaml ps
docker compose --env-file .env.production -f compose.prod.yaml logs -f app db
```

健康检查：

```text
https://your-domain.com/api/health
https://your-domain.com/api/ready
```

## 7. 后续更新

以后服务器更新只需要：

```bash
cd zensdazi
sh docker/one-click-prod.sh
```

脚本会自动拉最新代码并重建容器。

## 8. 重要文件

- `compose.prod.yaml`
- `docker/deploy.sh`
- `docker/deploy.ps1`
- `docker/one-click-prod.sh`
- `docker/one-click-prod.ps1`
- `.env.production`

## 9. 注意事项

- 不要把 `.env.production` 提交到 GitHub
- `AUTH_URL` 最好改成你的真实域名
- 如果服务器走反向代理，域名和端口要和实际访问地址一致
- `AUTH_GITHUB_*` / `AUTH_LINUX_DO_*` 这些第三方登录参数仍然需要你自己填
