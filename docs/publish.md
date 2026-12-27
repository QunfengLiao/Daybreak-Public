# 第一次公开前

这份清单适用于桌面代码和配套资源。当前源码、可运行的本机程序与已经对外发布的版本是三种不同状态。在首个正式包开放前，首页应清楚说明获取方式和可用平台。

## 1. 只交付审核过的历史

- [ ] 从独立桌面仓库的 `main` 开始，核对 `git status --short --branch`、`git log --all --oneline`、`git remote -v` 和 `git ls-files`。检查提交作者、邮箱、分支和标签。按维护者选择设置公开提交身份或 [GitHub 隐私邮箱](https://docs.github.com/en/account-and-profile/reference/email-addresses-reference)。不要直接推送旧开发仓库的所有分支和历史。
- [ ] 检查全部待公开提交。禁止包含个人手帐、照片、录屏、路径、密钥、签名密码、缓存、未审阅的构建产物和独立网站的源文件。发现凭据泄露时先撤销和轮换，再处理有问题的历史。忽略规则无法清除旧提交。
- [ ] 运行 `pnpm run check:public`。它核对两种语言的文档、相对链接、演示图、许可、素材和 Git 文件范围，不能代替人工审阅或凭据审计。
- [ ] 核对 [MPL 正文](../LICENSE)、[分发说明](../NOTICE.md) 和 [素材来源](assets.md)。确认拥有相应的发布权，复核新图形、上游许可、摄影来源及两种系统的第三方组件声明。

## 2. 先做一次从零构建

- [ ] 在只有准备公开的文件、没有原工作区缓存的新目录中，按[开发指南](development.md)安装锁定依赖，运行 `pnpm run check`。在 Windows 运行 `pnpm run test:ui`，检查启动、保存、重开、备份、皮肤、日签和窄窗口。另行验证 macOS，记录芯片及操作系统。
- [ ] 0.8.0 之后，核对 Mac 安装包和更新包仅含 arm64。更新清单的目标必须恰好为 `darwin-aarch64` 和 `windows-x86_64`。官网和中英文首页在新包验证通过后同步切换。
- [ ] 按 [发版说明](updates.md) 准备隔离安装和升级验证。检查应用标识、更新地址、目标架构、升级失败恢复与明文备份提示。不要用真实手帐做迁移实验。
- [ ] 在 GitHub 的明暗主题和手机窄屏上预览两份首页。下载入口必须有真实可取得的包。未验证的平台要明示测试状态。

## 3. 获得发布授权后

- [ ] 先确认目标仓库、可见性和公开的分支范围。当前更新地址使用 `QunfengLiao/Daybreak-Public`。改名或 Fork 时同步核对更新源、构建标识、签名公钥与发版工作流。
- [ ] 配置维护者权限、受保护分支和发版标签。启用并验证 [GitHub 私密漏洞报告](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)。若此功能不可用，先取得负责人同意，在 [SECURITY.md](../SECURITY.md) 中写入真实的私下联络渠道。
- [ ] 开放代码与上传签名凭据、创建版本标签、分发安装包分别确认。日常 PR 不需要任何发布密钥。保护签名备份，限制发版工作流的修改和执行权限。
- [ ] 首个标签应能定位到构建所用的确切源码。验证下载地址、文件校验、签名、许可文本与更新清单。再同步更新[中文首页](../README.md)、[英文首页](../README.en.md)、[版本记录](../CHANGELOG.md)和独立网站上的下载说明。
