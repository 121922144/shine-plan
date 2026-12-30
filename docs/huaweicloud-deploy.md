# 华为云独立部署（第一阶段）

此分支保持 Vercel/Neon 构建和连接方式不变，额外支持 Ubuntu 上的 Node.js + PostgreSQL。尚未替换现有 Neon Auth，因此邮箱验证码仍由原认证服务处理；生产数据和认证用户 ID 迁移、定时推送及 HTTPS 需要单独验证后启用。无须将生产密钥放入 GitHub Actions 或构建包。

- `npm run build:huaweicloud`：Node.js 独立构建，隐藏正式版测试按钮。
- `npm run start:huaweicloud`：启动服务器。
- GitHub Actions 的 Huawei 构建任务使用临时数据库，验证后将 `.output` 和 `schema.sql` 打包。
- 华为云数据库先保持为空，不导入生产数据。使用应用角色通过 `psql -h 127.0.0.1 -U shine_app -d shine_plan -v ON_ERROR_STOP=1 -1 -f schema.sql` 初始化数据表。
- 运行时配置：`SHINE_DB_DRIVER=postgres`、`DATABASE_URL=postgresql://shine_app:<URL编码后的密码>@127.0.0.1:5432/shine_plan`、`HOST=127.0.0.1`、`PORT=5190`；`SITE_ORIGIN` 为最终 HTTPS 域名。密码和其他密钥放入服务器权限受限的环境文件，不进入版本库。
- 生产迁移前务必备份原 Neon 数据、验证登录账户映射、课表和星星罐数据，测试 PWA 缓存、音频及推送，再切换域名。不要在两个环境同时启用正式提醒调度。
