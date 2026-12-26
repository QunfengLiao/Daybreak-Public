# Daybreak 桌面安装与发版

## 用户如何更新

从 0.7.0 开始，首次使用安装包，后续在「设置 → 软件更新」完成。Windows x64 使用 `_x64-setup.exe`。Mac 根据「关于本机」选择 Apple 芯片的 `_aarch64.dmg` 或 Intel 的 `_x64.dmg`，将 Daybreak 拖入「应用程序」后再打开。签名文件和 `.app.tar.gz` 供更新器使用。

- 正在使用常用版便携程序时，先确认保存，结束专注，退出所有旧窗口，备份原数据目录，再安装。Windows 从开始菜单打开安装版。若「更新」仍显示便携版，请检查快捷方式的目标。常用版沿用 `app.daybreak.notebook`，新版首次打开会把数据库升级到 v6，旧程序需要升级前的副本。独立体验版保留自己的手帐。
- 默认在进入手帐约 10 秒后和每 6 小时检查 GitHub。发现更高的正式版本后，后台下载并校验，设置按钮会显示一个圆点。选择「重启并更新」才安装。可以先关面板继续写，完全退出会释放已下载的更新包。关闭「自动检查并下载」后仍可手动检查和下载。
- 保存失败、日记未写入、正在编辑重要日子、备份中、专注中或快速记录小窗未关闭时，请先处理再重启。网络不可用时手帐照常使用。GitHub 和下载服务可以看到网络连接与请求的文件名，更新请求不携带手帐内容或访问令牌。

## 日签下载入口

下载页尚未开放时保持 `DAYBREAK_DOWNLOAD_URL` 未设置。此时日签没有二维码开关。确认官网的下载区能从手机和电脑打开，安装包也能正常获取后，才在构建环境或 GitHub Actions 的同名仓库变量中填入 `https://liaoqunfeng.asia/daybreak/#download`，重新构建客户端。开关每次默认关闭。旧日签无法更改，后续换包仍应保留该地址。

构建只接受这一个正式地址，不附带查询参数、用户标识或版本号。测试使用[隔离日签回归](engineering.md#060--明信片日历和分享验收)，不要往发布环境里填测试域名。

## 首次启用 GitHub 发版

请先完成[首发清单](publish.md)中的源码、许可、构建检查和发布授权。

发布工作流会在构建安装包前复查跟踪文件、文档引用、配图来源和提示音。可在本机运行 `pnpm run check:public` 复现。文件名检查只覆盖常见风险，仍需人工审阅变更内容、图片和提交历史。

源码和安装包共用 [QunfengLiao/Daybreak](https://github.com/QunfengLiao/Daybreak)。客户端读取固定的[更新清单](https://github.com/QunfengLiao/Daybreak/releases/latest/download/latest.json)。仓库和第一份带清单的 Release 就绪前，手动检查可能提示暂未找到清单。

1. 确认源码、历史提交和资源适合公开，再将代码放到这个**公开仓库**的默认分支并启用 Actions。标准托管运行器在公开仓库可[免费使用](https://docs.github.com/en/actions/concepts/billing-and-usage)。本方案需要匿名读取发布附件，私有仓库不会触发发版。请勿把 GitHub 令牌放进客户端。
2. 备份更新签名密钥。保留加密的 `updater.key`、配对公钥和独立保管的签名密码。Windows 本机默认从 `%USERPROFILE%\.tauri\daybreak\` 读取，`password.dpapi` 只供原 Windows 用户在原机解密。换机或重装前请将密码存入受保护的密码管理器。GitHub Secrets 不能用作可读备份。丢失原密钥或密码会使旧客户端无法验证用新密钥签发的更新。
3. 在持有密钥的 Windows 电脑上，用有该仓库管理权限的账号登录 [GitHub CLI](https://cli.github.com/)。先执行 `pnpm run release:secrets` 做离线核对。**确定要上传两个仓库机密时**，再执行 `pnpm run release:secrets -Upload`。脚本只允许写入上述公开仓库，任一同名机密已存在时停止。也可在 Settings → Secrets and variables → Actions 手工设置 `TAURI_SIGNING_PRIVATE_KEY` 为加密私钥的完整文件内容，`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 为对应密码。请勿粘贴本机路径、DPAPI 文件内容或公钥。限制可以修改工作流和推送发布标签的人员。
4. 核对[本次更新说明](release-notes.md)和版本，进入 Actions → **Release Daybreak** → **Run workflow**，选择默认分支。首次可直接发布当前 0.7.0。待工作流完成，检查 Releases 的最新版本、安装包、`SHA256SUMS` 及 `latest.json` 是否能匿名下载。其他人装上 0.7.0 后，可从下一个更高版本开始体验自动更新。

## 后续发版

以目标版本 0.7.1 为例，在项目根目录执行以下命令。

```sh
pnpm run release:version 0.7.1
```

命令只同步四处版本号。更新 [release-notes.md](release-notes.md)，用简短的纯文本说明这次具体变化。运行 `pnpm run check`，提交并推送经审核的代码。然后任选一种方式发版。

- 从 GitHub Actions 的 **Release Daybreak** 选择默认分支运行。工作流从代码读取版本，按选中的提交创建标签和 Release。
- 在要发布的提交创建并推送同名版本标签，例如 `v0.7.1`。标签必须与代码版本一致。

普通分支推送不会发布。不要提前在 Releases 页面发布空版本，它可能让「最新版本」暂时失去更新清单。工作流会为 Windows x64、Apple 芯片和 Intel Mac 构建安装包，只在打包时传入签名密钥。所有平台完成后再次检查更新签名、版本和文件集合，生成一份合并清单和 SHA-256 校验文件。GitHub CLI [先创建草稿、上传附件，再公开](https://cli.github.com/manual/gh_release_create)。下载和发布失败时检查工作流日志与遗留草稿，避免覆盖已发布的同名文件。

## 本机检查与恢复

- `pnpm run release:windows` 从本机密钥目录或上述两个环境变量打包。在 `artifacts/releases/v<版本>/` 生成 Windows 安装程序和 `.sig`，不上传文件。单平台本机构建不生成覆盖其他平台的清单。
- `pnpm run test:updates` 在 Windows x64 构建两个使用随机名称、数据目录、注册表项和临时密钥的测试安装包。用本机 HTTP 服务模拟更新，测试重启和已保存数据，最后卸载测试程序。不要与同一构建目录下的其他桌面构建同时运行。测试截图在 `test-results/updates/`。
- 验证不通过时不要继续安装。核对仓库、版本标签、清单、签名及打包密钥。已公开的版本有问题时，修复后发布更高版本。若数据库已升级，回退应用前先保留现有数据，按 [使用指南的备份范围](guide.md#打开与升级)恢复匹配旧程序的副本。
- [Tauri 更新签名](https://v2.tauri.app/plugin/updater/)用于校验更新来源、内容和版本。当前未配置 Windows Authenticode 证书，Mac 使用[本机签名](https://v2.tauri.app/distribute/sign/macos/#ad-hoc-signing)，未做 Developer ID 公证。首次下载时系统可能显示警告或阻止打开。请核对可信来源和校验值，遵守设备的安全策略。
