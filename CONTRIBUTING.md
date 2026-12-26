# 一起开发 Daybreak

[English quick start](#english-quick-start) · [开发与验收](docs/development.md) · [架构](docs/architecture.md) · [独立报告安全问题](SECURITY.md)

文案、无障碍、日期规则和故障复现都能成为有价值的贡献。第一次参与可以从补充复现步骤、修正某个窄屏布局，或给某条日期规则增加测试开始。

## 先判断要在哪里沟通

- **一般问题**　写下版本、系统、安装方式和最短复现步骤。只附使用虚构记录生成的截图。删除用户名、路径和通知栏内容。
- **功能建议**　描述你当时想做什么、在哪一步卡住、怎样才算解决。涉及账号、同步、联网、数据格式或大范围视觉变更时，先开 Issue 讨论。
- **安全或隐私问题**　请按[私下报告流程](SECURITY.md)处理。不要在公开讨论中粘贴日记、数据库、备份、访问令牌或签名材料。

## 第一次运行

从自己的分支或 Fork 开始。使用 Node.js 24、pnpm 12、稳定版 Rust 和 [Tauri 2 开发环境](https://v2.tauri.app/start/prerequisites/)。在项目根目录运行

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run desktop:trial
```

独立体验版会保留之前的试用内容。不要把它当作随时可以清空的测试库。常规的 `pnpm run desktop` 与本机安装版共用个人手帐。自动化回归请用 `pnpm run test:ui`，由测试脚本创建临时标识和虚构数据。

## 一次改动解决一件事

1. 在独立分支完成可描述、可测试的改动。修复问题时先复现，再加入能防止它复发的检查。避免夹带重排格式、无关依赖或本机配置。
2. 保持纸质手帐的层级与留白。复用控件和主题变量，核对浅色、深色、窄窗口、键盘焦点和减少动态效果。新增颜色需保证文本对比度。应用内主要文案使用简体中文。
3. 离线仍应能写计划、日记和查看日期。新增联网操作说明触发时机、目的、发送的数据、关闭方式和离线行为。分享只包含用户同意的内容。
4. 不改写已发布的迁移。追加迁移并用虚构旧库验证升级、失败回滚、拒绝过高版本和重启后的数据。写入失败保留用户输入。跨窗口写入须处理版本冲突。
5. 新增图片、字体、音效或依赖时标明来源与许可，更新[素材清单](docs/assets.md)。不要把未获得授权的资源、个人截图或工具生成的日志带进仓库。

## 提交前验证

| 触及范围 | 建议的最小检查 |
| --- | --- |
| 文档、图片、许可证 | `pnpm run check:public`，预览中英文首页和相对链接 |
| 业务逻辑、存储或构建 | `pnpm run check`，加上相关单元测试 |
| 窗口、交互、持久化 | Windows 上运行 `pnpm run test:ui` 或[定向用例](docs/development.md#定向检查) |
| 更新与安装 | 隔离环境运行 `pnpm run test:updates`，核对变更前后的数据 |

运行 `git diff --check` 和 `git diff --cached --check`。同一 Rust 构建目录的桌面测试串行执行。无法验证某个平台时，说明缺口和已验证的替代场景。只改文档无需重建安装包。

## 提交 Pull Request

写清问题、改动、验证结果和遗漏的场景。界面变化请附虚构数据的前后对比图。数据格式变化说明升级和恢复措施。一次 PR 围绕一个主题，注明关联的 Issue。仓库维护者合并时统一提交标题，外部贡献无需为了调整表情或语言重写已有历史。

贡献者应有权提交相关内容。源码贡献按仓库的 [MPL-2.0](LICENSE) 提供。独立素材应附许可依据及署名要求。提交代码不授予官方标识、更新渠道或签名权限。请尊重不同经验水平的贡献者，围绕可复现的行为讨论。

## English quick start

Small, focused pull requests are welcome. For a new feature, explain the use case and the expected outcome first. Run the setup block above to open a separate, persistent trial notebook. Never test destructive operations with personal data. Use `pnpm run check` for code changes, `pnpm run check:public` for documentation, and the isolated Windows UI suite for desktop flows.

Describe what changed, how you verified it, and any untested platforms. Use fictional content in screenshots. Keep the app usable offline and explain new network or storage behavior. Only contribute work you can license under the project’s terms. Please use the [private security process](SECURITY.md) for sensitive reports.
