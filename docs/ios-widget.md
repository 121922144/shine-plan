# 闪闪课表 iOS 小组件

仅支持 Scriptable 小号桌面组件。登录邮箱并同步课表后，在设置 → 桌面课表小组件中生成连接码。下载 public/widgets/shine-timetable.js，保存到 Scriptable 文件夹或复制到新脚本，运行脚本选择连接课表并粘贴。再添加小号 Scriptable 桌面组件。

连接码以随机 256-bit token 生成，仅保存 SHA-256 哈希；客户端通过 Authorization Bearer 读取某个星期的课表，服务器不返回账户、备注、星星或设备数据。每账号一个连接码，有效期 180 天，重新生成或停用立即使旧码失效。Scriptable 使用 Keychain 保存凭证，同一天的课表可用于离线显示。iOS 控制刷新时机，离线缓存无法即时撤销；不要分享连接码。

部署：在对应环境的 Neon 数据库先执行 db/neon-migrations/20261215-account-widget-tokens.sql，再部署代码。生产和预览数据库分开。不要为了 Scriptable 关闭 Vercel Deployment Protection；受保护的 Preview 域名无法用普通外部 HTTP 请求完成登录。可先在 Scriptable 查看示例，正式域名发布后进行真实联网测试。

缺少课程时间显示 --:--，最后一节未设置结束时间则放学时间显示未设置。课程按节次排序，已结束灰色，当前/下一节高亮，周末空状态。脚本点击打开当前连接站点。仅提供小号，实际尺寸与更新行为需在 iPhone 验证。
