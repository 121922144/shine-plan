# 华为云自动部署（待安装）
仅使用现有 ECS、Nginx HTTPS 和公开仓库标准 GitHub Actions runner，不使用 OBS。公网仅复用 443；接收器监听 127.0.0.1:5191。流量及磁盘仍受现有套餐限制。

1. 确认现有 shine-plan.service 使用 shineapp、WorkingDirectory 位于 /opt/shine-plan/releases 下，当前版本保留 schema.sql。服务健康，磁盘剩余至少 2 GiB。/opt/shine-plan 与 /opt/shine-plan/releases 两级父目录必须为 root 所有且其他用户不可写；若不满足先核对实际权限，不要递归修改现有应用文件。
2. 确认 /etc/shine-plan-deploy.token 为 root:root、0600、64 位十六进制密钥，GitHub Actions secret 名为 HUAWEI_DEPLOY_TOKEN。不要将密钥放进仓库。
3. 从审核过的固定 Git commit 获取 scripts 下的 huawei-deploy.py、install-huawei-deploy.sh 和 huawei-deploy.nginx.conf，执行 bash install-huawei-deploy.sh。安装仅启动本地接收器。
4. 备份 Nginx 配置，在 test.shine-plan.top 的 HTTPS server 块加入 huawei-deploy.nginx.conf 的 location，执行 nginx -t && systemctl reload nginx。不要覆盖已有证书、反向代理配置。
5. POST 无密钥请求应返回 401；检查 systemctl status shine-plan-deploy。确认后才启用仓库变量 HUAWEI_AUTO_DEPLOY=true，并将测试分支变更合入 deploy/huaweicloud。
6. 构建成功后自动上传；通过 GitHub Actions 日志与 systemctl show shine-plan -p WorkingDirectory 验证版本。

安全限制：接收器独立非 root 用户，sudo 仅允许固定助手。认证、SHA256、包大小、路径和类型校验；不执行包内安装脚本，不写入环境文件，不修改数据库。schema.sql 不同时停止，需人工迁移。systemd drop-in 切换版本，健康检查失败恢复旧配置并重启；若旧版也无法启动需人工排查。保留历史版本，磁盘不足时停止，需定期清理。GitHub 上传串行，不自动重试 POST。自动部署未启用时只构建。尚未迁移 Neon 正式数据或认证。
