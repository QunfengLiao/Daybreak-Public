# Daybreak 桌面安装与发版

## 用户如何更新

从 0.7.0 开始，首次使用安装包，后续在「设置 → 软件更新」完成。Windows x64 使用 `_x64-setup.exe`。Mac 请将 Daybreak 拖入「应用程序」后再打开。0.7.0 和 0.8.0 使用通用安装包。之后的 Mac 版本只支持 Apple 芯片（`_aarch64.dmg`），不再向 Intel Mac 提供更新。签名文件和 `.app.tar.gz` 供更新器使用。

- 正在使用常用版便携程序时，先确认保存，结束专注，退出所有旧窗口，备份原数据目录，再安装。Windows 从开始菜单打开安装版。若「更新」仍显示便携版，请检查快捷方式的目标。常用版沿用 `app.daybreak.notebook`，新版0.8.0 首次打开会把数据库升级到 v7，旧程序需要升级前的副本。独立体验版保留自己的手帐。
- 默认在进入手帐约 10 秒后和每 6 小时检查 GitHub。发现更高的正式版本后，后台下载并校验，设置按钮会显示一个圆点。选择「重启并更新」才安装。可以先关面板继续写，完全退出会释放已下载的更新包。关闭「自动检查并下载」后仍可手动检查和下载。
- 保存失败、日记未写入、正在编辑重要日子、备份中、专注中或快速记录小窗未关闭时，请先处理再重启。网络不可用时手帐照常使用。GitHub 和下载服务可以看到网络连接与请求的文件名，更新请求不携带手帐内容或访问令牌。

## 日签下载入口

下载页尚未开放时保持 `DAYBREAK_DOWNLOAD_URL` 未设置。此时日签没有二维码开关。确认官网的下载区能从手机和电脑打开，安装包也能正常获取后，才在构建环境或 GitHub Actions 的同名仓库变量中填入 `https://liaoqunfeng.asia/daybreak/#download`，重新构建客户端。开关每次默认关闭。旧日签无法更改，后续换包仍应保留该地址。

构建只接受这一个正式地址，不附带查询参数、用户标识或版本号。测试使用[隔离日签回归](engineering.md#060--明信片日历和分享验收)，不要往发布环境里填测试域名。

## 首次启用 GitHub 发版

请先完成[首发清单](publish.md)中的源码、许可、构建检查和发布授权。

发布工作流会在构建安装包前复查跟踪文件、文档引用、配图来源和提示音。可在本机运行 `pnpm run check:public` 复现。文件名检查只覆盖常见风险，仍需人工审阅变更内容、图片和提交历史。

源码和安装包共用 [QunfengLiao/Daybreak-Public](https://github.com/QunfengLiao/Daybreak-Public)。客户端读取固定的[更新清单](https://github.com/QunfengLiao/Daybreak-Public/releases/latest/download/latest.json)。

1. 确认源码、历史提交和资源适合公开，再将代码放到这个**公开仓库**的默认分支并启用 Actions。标准托管运行器在公开仓库可[免费使用](https://docs.github.com/en/actions/concepts/billing-and-usage)。本方案需要匿名读取发布附件，私有仓库不会触发发版。请勿把 GitHub 令牌放进客户端。
2. 备份更新签名密钥。保留加密的 `updater.key`、配对公钥和独立保管的签名密码。Windows 本机默认从 `%USERPROFILE%\.tauri\daybreak\` 读取，`password.dpapi` 只供原 Windows 用户在原机解密。换机或重装前请将密码存入受保护的密码管理器。GitHub Secrets 不能用作可读备份。丢失原密钥或密码会使旧客户端无法验证用新密钥签发的更新。
3. 在持有密钥的 Windows 电脑上运行 `pnpm run release:secrets`，默认只在本机核对公钥、更新地址和凭据可用性。日常操作无需上传密钥。
4. 核对[本次更新说明](release-notes.md)和版本。进入 Actions → **Release Daybreak** → **Run workflow**，选择默认分支，填写完整提交号 `expected_sha`，保持 `publish` 关闭。分别选择 `windows-x86_64` 和 `darwin-aarch64` 发起两次，任一平台失败后可单独重试。选择 `both` 会把两个平台放在一次运行内。工作流检查 Windows 更新安装、Mac 应用仅含 arm64 架构以及磁盘映像的完整性。此时没有公开版本。

构建机会安装 Windows 安装包，或从已挂载的 DMG 复制 Mac 应用，核对许可文件，启动程序并只读检查手帐首页是否初始化。此测试仅供 GitHub 临时托管运行器执行，遇到现有数据会停止。请另行验证从旧版升级、下载提示与实际操作。

### 检查与构建如何配合

- 推送到 `main`、提交拉取请求时，**Daybreak checks** 先检查公开文件和提示音。仅改已列明的文档和展示图时略过桌面任务。安装包素材说明、发版说明、混合改动或无法判断时仍检查两端。手动运行可强制全量检查，版本标签不会额外触发这套检查。
- pnpm 复用依赖存储，Rust 按平台、工具链和用途区分依赖缓存。只在默认分支写入 Rust 缓存。每次重新编译应用、打包、启动实测。发布文件与签名不从依赖缓存取用。
- 本机签名模式下，两端可与主分支检查同时启动。上传前只复用同仓库、同一 `main` 推送提交、同平台已成功的 `pnpm run check` 步骤。结果缺失、跳过或查询失败时，在打包机运行该检查。Windows 升级测试和两端的安装启动验证始终执行。发布前另行确认该提交的桌面回归通过。

### 分别打包、统一收包

日常发版推荐在仓库根目录用已登录的 GitHub CLI 操作。先核对目标版本与完整提交号。预演只打印命令，不访问 GitHub，也不检查远端版本是否已占用。

```sh
pnpm run release:stage --dry-run
pnpm run release:stage
```

第二条会检查版本标签是否已存在，对照远端 `main` 和干净的本机 `HEAD`，同时请求两个独立的待签名任务。保留两条运行链接末尾的编号。网络超时时先看 Actions，避免重复触发。若 Windows 失败，Mac 还在排队，也可直接重跑那次 Windows 任务，或只运行 `pnpm run release:stage windows-x86_64`。Mac 对应 `pnpm run release:stage darwin-aarch64`。若期间换过提交，两个平台都要从同一新提交构建。

两个任务成功后按 Windows、Mac 的顺序传入运行编号。如果在网页选过 `both`，相同编号传两次。

```powershell
$win = Read-Host 'Windows 运行编号'
$mac = Read-Host 'Apple 芯片 Mac 运行编号'
pnpm run release:collect $win $mac
```

收包脚本核对仓库、工作流、分支、提交、待签名步骤及运行结果。从两个任务的 **Record package digests for the maintainer** 日志独立取得摘要，核对 `release-windows-x86_64`、`release-darwin-aarch64` 的文件名和 SHA-256。三份原文件全部通过才写入 `artifacts/releases/v<版本>/`，拒绝覆盖已有目录。若因网络问题下载失败，可重试收包，附件保留三天。收包时按平台报告启动等待、任务执行和主要步骤耗时。任务执行包含各步骤，重跑导致时间戳冲突时省略对应项。文件或摘要异常时先查明原因，不要直接签名。

### 在本机签名和发布

核对桌面检查、两个打包任务和收包脚本打印的三项摘要。确认后在保存签名密钥的本机执行输出的 `scripts/sign-staged.ps1` 命令。打包和收包均不会签名、创建标签或公开版本。签名脚本会再次核对指定的三个文件，在本机签署两个更新载荷并用应用公钥复核版本及签名。清单只包含 `windows-x86_64` 和 `darwin-aarch64`。Apple 芯片 Mac 更新包后缀为 `_aarch64.app.tar.gz`。DMG 用于首次安装。

核对 `SHA256SUMS`、`latest.json`、两个安装包、一个 Mac 更新包和两份签名。以已验证的完整提交号为目标创建 Release 草稿，核对全部附件和说明后再发布。不要把密钥、密码、日志或测试数据附到版本里。发布后保留原签名目录，在相同的版本提交上运行以下命令。

```sh
pnpm run release:verify
```

命令只读校验本次发版的原件和签名。先匿名读取客户端的 `latest.json` 地址。内容一致后并行下载两端安装包、Mac 更新包、签名和校验清单，对照本机字节数与 SHA-256。成功后打印两个正式下载链接。此操作会产生真实的附件下载请求，统计下载量时应考虑验收流量。它不会创建、覆盖或撤回 Release。

验证通过就报告可下载的版本和链接。用已发布的旧客户端验证升级后再报告实测平台及结果。官网更新和后续检查分开汇报。若清单尚未刷新或网络出错，保留已发布版本，排查后单独重试校验。发现字节或签名不一致时停止分发并核查附件来源。

## 后续发版

以目标版本 0.8.1 为例，在项目根目录执行以下命令。

```sh
pnpm run release:version 0.8.1
```

命令只同步四处版本号。更新 [release-notes.md](release-notes.md)，用简短的纯文本说明这次具体变化。运行 `pnpm run check`，提交并推送经审核的代码。默认沿用本机签名流程。

### 可选的 Actions 签名

仅在维护者另行授权上传机密后使用。用有管理权限的 GitHub CLI 账号运行 `pnpm run release:secrets -Upload`，配置加密私钥和密码两个仓库机密。限制可以修改工作流和创建版本标签的人员。此时可在默认分支运行 **Release Daybreak** 并选择 `both`、勾选签名发布，或把仓库变量 `DAYBREAK_CI_SIGNING` 设为 `true` 后推送与版本匹配的标签。

普通分支推送不会发布。工作流只在打包时使用更新签名密钥。两个平台都通过才会校验签名、汇总清单并发布。若上传失败，请检查工作流日志和遗留草稿，避免覆盖同名文件。最后一步匿名验证发生在发布之后。若只有此步失败，先检查线上状态，勿重新发布同名版本。

## 本机检查与恢复

- `pnpm run release:windows` 从本机密钥目录或上述两个环境变量打包。在 `artifacts/releases/v<版本>/` 生成 Windows 安装程序和 `.sig`，不上传文件。单平台本机构建不生成覆盖其他平台的清单。
- `pnpm run test:updates` 在 Windows x64 构建两个使用随机名称、数据目录、注册表项和临时密钥的测试安装包。用本机 HTTP 服务模拟更新，测试重启和已保存数据，最后卸载测试程序。不要与同一构建目录下的其他桌面构建同时运行。测试截图在 `test-results/updates/`。
- 验证不通过时不要继续安装。核对仓库、版本标签、清单、签名及打包密钥。已公开的版本有问题时，修复后发布更高版本。若数据库已升级，回退应用前先保留现有数据，按 [使用指南的备份范围](guide.md#打开与升级)恢复匹配旧程序的副本。
- [Tauri 更新签名](https://v2.tauri.app/plugin/updater/)用于校验更新来源、内容和版本。当前未配置 Windows Authenticode 证书，Mac 使用[本机签名](https://v2.tauri.app/distribute/sign/macos/#ad-hoc-signing)，未做 Developer ID 公证。首次下载时系统可能显示警告或阻止打开。请核对可信来源和校验值，遵守设备的安全策略。
