# 闪闪计划 SHINE PLAN

## 开发与部署

项目使用 React 19、Vinext 1、Vite 8 和 npm。需要 Node.js 22.13 或更新版本；依赖版本由 `package-lock.json` 固定。

### 本地开发

```bash
git pull
npm ci
npm run dev
```

打开 `http://localhost:5190`。开发服务器监听 `0.0.0.0`，本地和 Codespaces 使用同一命令。普通开发模式适合检查页面；需要本地 Cloudflare D1 运行时的接口测试时，先运行 `npm run db:local:migrate`，再运行 `npm run dev:cloudflare`。不要将正式站点的数据库或密钥用于开发预览。

`npm run typecheck` 执行 TypeScript 检查。原有 `npm run build` 继续生成 Cloudflare Workers / Sites 构建产物到 `dist/client` 和 `dist/server`。

### GitHub Codespaces

在 GitHub 仓库点击 **Code → Codespaces → Create codespace on main**。首次创建会自动安装依赖并初始化独立的本地 D1 测试库。在 Codespaces 终端运行 `npm run dev`，然后在 **Ports** 中打开转发的 **5190** 端口；默认保持端口为 Private。需要测试数据接口时改用 `npm run dev:cloudflare`。停止本地电脑不会停止 Codespace 中的开发服务器，但 Codespace 闲置后会自动暂停。

### Vercel

Vercel 使用独立的 Nitro 构建路径；不会改变本地开发或现有 Sites 构建。**在确定 Vercel API 后端并完成验证前，请不要启用自动部署。**之后导入 GitHub 仓库时使用：

| 设置 | 值 |
| --- | --- |
| Root Directory | 仓库根目录 |
| Framework Preset | Nitro |
| Install Command | `npm ci` |
| Build Command | `npm run build:vercel` |
| Output Directory | 保持 Nitro 预设默认值；构建实际生成 `.vercel/output`（Vercel Build Output API） |
| Node.js | 22.x，至少 22.13 |
| Production Branch | `main` |

连接 GitHub 后，`main` 的提交用于 Production，其他分支及 PR 用于 Preview。项目只有 `/` 页面；课表和设置在首页内切换，没有需要额外 SPA rewrite 的二级页面。静态资源使用根路径，例如 `/manifest.webmanifest`。Vercel 的 `VERCEL_URL` 用于未设置 `SITE_ORIGIN` 时的页面元数据地址。

**Vercel + Neon 后端迁移中：**开发分支已将 `/api/*` 的数据库操作改为使用服务器端 `DATABASE_URL` 访问 Neon PostgreSQL。前后端使用同一个 Vercel 项目，同域名调用 `/api/*`，无需 `VITE_API_BASE_URL`。新建的 Neon 数据库需要先运行 [建表 SQL](scripts/neon-schema.sql) 才能正常读写，完整步骤见 [Neon 配置说明](docs/neon-setup.md)。Production 分支 `main` 不会自动包含开发分支的迁移改动。

### 环境变量

`.env.example` 只列出变量名和安全示例。`.env`、`.env.local` 等实际值已被 Git 忽略。`SITE_ORIGIN` 可选，用于页面元数据；本地默认 `http://localhost:5190`，Vercel 可使用系统提供的 `VERCEL_URL`。`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT` 和 `DISPATCH_SECRET` 用于推送通知及提醒派发，按需在实际运行环境中单独配置，不要提交到 Git。

| 环境 | 配置方式 |
| --- | --- |
| 本地开发 | 使用默认地址；运行 `db:local:migrate` 后可在 `dev:cloudflare` 下测试本地 D1。按需在被忽略的 `.env.local` 设置提醒密钥。 |
| Codespaces | 自动安装依赖并初始化独立本地 D1；密钥使用 Codespaces secrets，不能放进仓库。 |
| Vercel Preview | 将 Neon 数据库连接到 `shine-plan` 的 Preview 环境并确认存在服务器端 `DATABASE_URL`；运行首次建表 SQL。 |
| Vercel Production | Preview 验证通过后再把相同的 Neon 集成接入 Production，合并开发分支后部署。 |

`DATABASE_URL` 是私密的服务器端数据库连接串，只能作为 Vercel 环境变量由后端读取，绝不能放在任何 `VITE_` 变量中。预览与生产可以使用 Neon 分支隔离数据；切换 Production 之前，请先确认数据迁移需求。Web Push 仍需单独配置 VAPID 密钥和派发调度，数据库连通并不意味着每日提醒已经可以按时发送。

### 固定测试环境（课表及提醒功能）

后续测试改动统一提交到 `feat/dismissal-reminders` 分支，使用 Vercel 自动更新的分支域名：

https://shine-plan-git-feat-dismissal-1f9542-121922144-qqcoms-projects.vercel.app

不要使用每次构建新生成的 Deployment URL，也不要删除、重建此 Git/Neon Preview 分支。固定测试环境对应 Neon `preview/feat/dismissal-reminders`，与 Production 的数据库隔离。已有 Neon 测试库执行 `scripts/neon-schedule-backups.sql` 增量迁移；新库执行完整 `scripts/neon-schema.sql`。备份只包含课程字段，每设备一份手动快照；更新备份仅替换课表，恢复码保持不变。旧库升级恢复码功能前执行 `scripts/neon-recovery-code.sql`（只新增加密字段，不修改旧备份）。恢复码由设备凭证派生的密钥加密保存，仅原设备联网后可查看；旧版有效本机恢复码自动加密保存，丢失旧码时需用户明确确认重置。换设备或清除设备凭证前请复制保存恢复码，不跨不同 Neon 数据库使用。

### 可选邮箱验证码登录

使用分支独立的 Managed Neon Auth；试用共享邮件服务，正式上线前配置独立 SMTP 和正式域名。设置以下仅服务器可读的环境变量：`SHINE_NEON_AUTH_URL`、`SHINE_AUTH_COOKIE_SECRET`（至少 32 字符随机值）、`SHINE_ACCOUNT_BACKUP_SECRET`（独立且持久的随机值，不能随意轮换）。已有库部署前执行 `scripts/neon-account-schedules.sql` 和恢复码迁移。不要把测试 Auth URL 或密钥用于生产。

匿名模式保持不变。首次登录有本机课程时需要用户明确选择绑定；已有不同课表时展示冲突选择，账号修改通过版本号拒绝过期的写入。账号课表与设备数据分开，登录设备刷新/重新聚焦及周期性读取更新；设备提醒订阅与时间仍独立，已绑定设备使用账号课表生成每日推送。退出登录解除提醒绑定，并经确认保留本机课表。账号备份独立于历史匿名备份，同一账号的恢复码保持稳定，原匿名备份不自动迁移或删除。

### 星星罐（松鼠藏宝屋 · 测试阶段）
从首页「今日小目标」进入星星罐二级页面，不增加底部导航。可新建多个自定义名称、目标星星数量和奖励的星星罐，点击罐子记录加星或调整，集满后兑换（保留多余星星），支持编辑、删除和历史记录查看。今日任务由用户勾选，按日期重新统计；星星由家长手动记录，不自动分配到任何罐子。

测试阶段星星罐与任务数据通过浏览器 localStorage 保存，已登录与未登录数据分别隔离。尚未接入邮箱账号的跨设备星星罐同步；清除浏览器站点数据会丢失本机星星罐记录。课表、提醒、备份和账号同步使用原有逻辑，不读写星星罐数据。
