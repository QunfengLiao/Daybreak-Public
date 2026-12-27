# Daybreak 项目代理工作指令

Daybreak 是一本可离线使用的每日手帐。桌面端用 React 和 TypeScript 展示计划、专注、日记和生活，Tauri 2 连接 Rust 与本机 SQLite。控件预览有独立入口。仓库只维护桌面应用及配套开发工具。

## 每次改动先检查

1. 阅读 [贡献指南](CONTRIBUTING.md)，核对 Git 分支、工作区差异和本次任务。只处理相关文件，已有改动不改写、不回退。
2. 保留纸张、装订线、页脚和翻页的一致性。复用主题与控件，检查键盘、触控、低窗口、深浅色与减少动态效果。皮肤插画及版式从 [Bookplate](src/components/Bookplate.tsx) 和 [BookplateArt](src/components/BookplateArt.tsx) 开始。
3. 核心记录允许离线读写。新增联网操作交代目的、触发条件、请求内容、关闭方式和离线降级，更新 [隐私说明](PRIVACY.md)。避免把日志、路径或隐私内容发往外部。
4. 有关个人资料、分享或备份的变更须覆盖默认隐藏、取消、失败恢复与重启。只使用随机测试标识及虚构记录。不可使用个人数据库和已有体验手帐做实验。
5. 一次解决一个问题。涉及兼容性、数据格式、更新签名、依赖或大幅界面变更时先交代影响。代理不得自行决定上传密钥、发布版本、推送或重写历史。

## 任务入口与按需读取

| 要做的事 | 先看哪里 |
| --- | --- |
| 启动、试用、找命令或确认数据目录 | [README](README.md)、[package.json](package.json) |
| 改功能、查验收场景、评审已有行为 | [工程计划](docs/engineering.md) 中对应的用户操作与通过标准 |
| 改保存、窗口通信、数据库或设备权限 | [架构与数据契约](docs/architecture.md)、对应的前端适配文件与 Rust 命令 |
| 改控件或明信片原画 | 按任务选读 [控件说明](controls/README.md) 或 [原画说明](scripts/illustrations/README.md) |
| 改自动更新、安装包或发版流程 | [安装与发版](docs/updates.md)、[发版工作流](.github/workflows/release.yml)。面向用户的本次说明写在 [release-notes.md](docs/release-notes.md) |

按本次任务选择入口。先查现有实现和测试，沿用同类功能的做法。修复缺陷时先复现，再补能覆盖该问题的测试。目录职责、启动方式或检查命令变化时，同步修订本文件和对应说明。

## 目录与职责

### 仓库根目录

| 路径 | 用途与修改位置 |
| --- | --- |
| [src/](src/) | 客户端源码。根目录的 [index.html](index.html) 加载 [src/main.tsx](src/main.tsx)，后者按窗口选择主手帐、专注小窗或快速记录。[App.tsx](src/App.tsx) 协调分区、日期和主题，`shell.css` 管理整本手帐的布局 |
| [src-tauri/](src-tauri/) | 原生程序、SQLite、系统能力和安装包配置。Rust 依赖在 `Cargo.toml` 和 `Cargo.lock`，应用标识、窗口、安全策略与更新地址在 [tauri.conf.json](src-tauri/tauri.conf.json) |
| [controls/](controls/) | 共享控件和独立试用页。[controls/src/](controls/src/) 的 `App.tsx` 负责演示，`tokens.css` 维护颜色、字阶和间距。[components/ui/](controls/src/components/ui/) 维护输入、按钮和浮层，`controls/src/lib/` 放样式工具，`controls/assets/` 放字体和许可。共享改动会影响桌面端 |
| [assets/](assets/) | 应用图标源稿 [daybreak.svg](assets/daybreak.svg)。平台图标在 [src-tauri/icons/](src-tauri/icons/)，其中 [android/](src-tauri/icons/android/) 和 [ios/](src-tauri/icons/ios/) 按平台和尺寸存放资源 |
| [src/assets/](src/assets/) · [public/](public/) | 客户端导入的字体、插画和提示音在 `src/assets/`，实地录音在 [ambience/](src/assets/ambience/)，来源见[素材说明](docs/assets.md)。随构建原样复制的许可声明和明信片成品在 `public/` |
| [scripts/](scripts/) | 开发启动、素材生成、桌面回归、打包与发版。`desktop.mjs` 调用 Tauri，`toolchain.mjs` 处理本机工具链，`edition.mjs` 区分体验版，`ui-test.mjs` 组织窗口测试 |
| [tests/](tests/) | 按功能组织的 Vitest 测试。Rust 测试在 [src-tauri/src/tests.rs](src-tauri/src/tests.rs) 和各模块的测试块中 |
| [docs/](docs/) | 工程计划、架构与数据契约、升级指南、发版说明。详细流程留在对应文档，入口见上表 |
| [.github/workflows/](.github/workflows/) · [.openidea/](.openidea/) | `check.yml` 按改动执行 Windows 和 macOS 检查，`release.yml` 构建和发布安装包。两者共用 [desktop-setup](.github/actions/desktop-setup/action.yml) 安装依赖。[run.toml](.openidea/run.toml) 定义 OpenIDEA 本地运行配置 |

### 客户端功能

[src/components/](src/components/) 放通用日历、翻页交互和手帐页底插画。业务页面和状态按功能放在 [src/features/](src/features/)，版本化分区共用 [usePage.ts](src/features/usePage.ts)。下表中的 Rust 文件位于 [src-tauri/src/](src-tauri/src/)。

| 功能目录 | 从哪里改 | 关联代码 |
| --- | --- | --- |
| [plans/](src/features/plans/) | `DayPlans.tsx` 日程页，`photo-page.css` 管照片背景和明信片收放布局，`usePlanner.ts` 编辑与提交，`drafts.ts` 草稿，`Tomorrow.tsx` 安排明天，`QuickAdd.tsx` 快速记录 | `plans.rs`、`storage.rs`、`continuity.rs`、`capture.rs` |
| [focus/](src/features/focus/) | `timer.ts` 计算时间，`useFocus.ts` 管理计时与记录，`CategoryPicker.tsx` 与 `statistics.ts` 管分类与统计，`Seascape.tsx` 和 `FocusArt.tsx` 绘制航程与各套纸张的风景，`ambience.ts` 和 `useAmbience.ts` 负责离线环境声，`MiniClock.tsx` 和 `useMini.ts` 负责小窗 | `src/platform/mini.ts`、`mini.rs`、[pages/categories.rs](src-tauri/src/pages/categories.rs) |
| [journal/](src/features/journal/) | `JournalPage.tsx` 编辑正文、照片和自动保存，`JournalIndex.tsx` 查找历史日记 | `src/platform/pages.ts`、`src/platform/notebook.ts`、`pages.rs` |
| [life/](src/features/life/) | `LifePage.tsx` 和 `OccasionEditor.tsx` 管重要日子，`dates.ts`、`lunar.ts`、`holidays.ts` 管日期与调休，`CycleDialog.tsx` 管月信和隐藏名称后的个人记录 | `pages.rs`、`privacy.rs`。月历展示另看 `src/components/Calendar.tsx` |
| [notebook/](src/features/notebook/) | `Notebook.tsx` 管设置、备份和更新，`WeekReview.tsx` 管周回顾，`YearReview.tsx` 保留待年底评估，当前不挂载。`BookCover.tsx` 管封面，`Places.tsx` 管常用入口，`DeviceBackup.tsx` 管本机备份 | `archive.rs` 处理年册与备份文件，`backup.rs` 管自动备份，`places.rs` 管常用路径 |
| [schedule/](src/features/schedule/) | `PeriodBar.tsx` 日周月年，`WeekSpread.tsx` 周排期，`Goals.tsx` 月历与扉页，`ScheduleDialog.tsx` 编辑入口，`useSchedule.ts` 读写与撤销 | [schedule.rs](src-tauri/src/schedule.rs)、[schedule/](src-tauri/src/schedule/)、[007_schedule.sql](src-tauri/migrations/007_schedule.sql) |
| [postcards/](src/features/postcards/) | `gallery.ts` 管选图，`groups.ts` 和 `week.ts` 管分组及按周安排，`Album.tsx`、`Collection.tsx` 和 `GroupEditor.tsx` 管浏览与编辑，`PictureViewer.tsx` 管大图预览，`cache.ts` 管缓存 | 日程页相框在 [plans/Postcard.tsx](src/features/plans/Postcard.tsx)，摄影来源见 `photography.json`，下载校验在 `photography.rs`，图片导出由 `save.ts` 和 `poster.rs` 处理 |
| [share/](src/features/share/) | `Studio.tsx` 编辑日签，`paint.ts` 与 `lettering.ts` 绘制和排版，`export.ts` 导出 | `poster.rs` 校验并保存 PNG。测试默认隐私、分页、取消和同名文件 |
| [skins/](src/features/skins/) | `SkinStudio.tsx` 编辑皮肤，`PhotoCrop.tsx` 裁切照片，`appearance.ts` 管外观设置 | `src/App.tsx` 应用主题，`pages.rs` 校验保存内容 |

### 跨目录修改

桌面入口 [main.rs](src-tauri/src/main.rs) 调用 [lib.rs](src-tauri/src/lib.rs) 初始化应用、数据库和窗口。前端通过 [src/platform/](src/platform/) 调用 Tauri 命令，摄影下载、图片保存和日签导出分别从 `src/features/postcards/cache.ts`、`src/features/postcards/save.ts` 和 `src/features/share/export.ts` 调用。界面负责交互与错误提示，Rust 校验参数、检查权限并保存数据。错误只返回稳定的错误码，避免泄露路径、SQL 和私人内容。

- **排查保存问题**　计划从 `usePlanner.ts` 和 [src/platform/plans.ts](src/platform/plans.ts) 查起，再看 [commands.rs](src-tauri/src/commands.rs) 的命令、`plans.rs` 的业务规则和 `storage.rs` 的事务。日记、专注等分区的版本化读写走 [src/platform/pages.ts](src/platform/pages.ts) 与 [pages.rs](src-tauri/src/pages.rs)。写入失败或版本冲突时保留草稿，避免覆盖另一窗口的新内容。
- **新增原生命令**　核对前端参数、Rust 实现、`lib.rs` 注册、[build.rs](src-tauri/build.rs) 命令清单和 [capabilities/](src-tauri/capabilities/) 窗口授权。通用读写留给 `main`，`quick-add` 只追加计划，`focus-mini` 只接收计时摘要、纸张、深浅模式和可选的取色数值，并发送控制动作。不要向小窗传照片或路径。
- **数据库升级**　在 [src-tauri/migrations/](src-tauri/migrations/) 追加递增编号的 SQL，在 [storage.rs](src-tauri/src/storage.rs) 接入版本判断与迁移。用独立库验证新建、旧库升级、失败回滚和拒绝未来版本，保留已发布的迁移。
- **明信片素材**　在 [scripts/illustrations/](scripts/illustrations/) 改原画，核对 [editions.json](src/features/postcards/editions.json) 中的编号和顺序，运行 `node scripts/print-postcards.mjs p08` 可只重绘一张。保留已有编号与收藏的对应关系，提交 [public/postcards/](public/postcards/) 中对应的 WebP。
- **软件更新**　界面和状态在 [SoftwareUpdate.tsx](src/features/notebook/SoftwareUpdate.tsx) 与同目录的 `updates.ts`，调用入口在 [src/platform/updates.ts](src/platform/updates.ts)，下载、验签和安装在 [updates.rs](src-tauri/src/updates.rs)。发版时由 [scripts/release.mjs](scripts/release.mjs) 核对版本、打包并生成清单。保留签名和版本校验，安装前等用户确认。

## 数据隔离与操作范围

- **手帐隔离**　`pnpm run desktop` 和常用安装版共用 `app.daybreak.notebook`。手动试用选 `pnpm run desktop:trial`，它会保留 `app.daybreak.continuity` 中的体验数据。桌面自动化回归使用随机应用标识和虚构记录。不要用个人手帐或已有体验手帐做覆盖、恢复或迁移演练。
- **发行架构**　0.8.0 之后只发布 Windows x64 和 Apple 芯片 Mac（arm64）。Mac 使用 `aarch64-apple-darwin`，安装包后缀为 `_aarch64.dmg`，更新清单只提供 `darwin-aarch64` 这一种 Mac 目标。保留历史版本的原文件与链接，不再构建通用版或 Intel 包。
- **构建与发布**　`pnpm run build:windows` 生成便携版，`pnpm run update:windows` 还会切换本机常用版和快捷方式，`pnpm run release:windows` 生成带更新签名的安装包。上传密钥、推送发版标签和公开 Release 前核对用户授权的仓库与操作。
- **双平台发版**　按[安装与发版](docs/updates.md)操作。`pnpm run release:stage --dry-run` 离线预演，获准后才执行实际打包。默认独立发起 Windows 和 Apple 芯片 Mac 任务，失败时只重试同提交的失败平台。用 `release:collect` 核对两个运行编号和附件，保留本机签名。发布后运行 `pnpm run release:verify`，匿名下载和摘要核验通过即告知可用，旧版升级、官网和后续检查另报结果。
- **本机目录**　`node_modules/` 是依赖，`.tools/` 是可选的本机工具链。`dist/` 是客户端网页构建结果，`src-tauri/target/` 是 Rust 构建目录，`src-tauri/gen/` 和 `src-tauri/permissions/autogenerated/` 由 Tauri 生成。`artifacts/` 存放构建与交付物，`test-results/` 存放测试结果。修改源文件后重新生成。个人数据库、真实照片和截图、原始测试产物、安装包、令牌和签名私钥不入库。首页展示图只允许由 `pnpm run docs:images` 从隔离用例生成、人工检查后保存到 `docs/images/`。

## 验证与评审

从仓库根目录执行命令。开发环境使用 Node.js 24、pnpm 12 和稳定版 Rust。首次安装依赖用 `pnpm install --frozen-lockfile --ignore-scripts`。按改动及其直接影响选择检查。

| 改动范围 | 检查方式 |
| --- | --- |
| 项目说明或协作规则 | 执行 `pnpm run check:public`，核对路径、链接、命令和规则一致性，检查 Git 差异与空白字符 |
| 前端逻辑、Rust 或跨层契约 | `pnpm test` 跑前端单测。综合检查用 `pnpm run check`，含应用与控件类型检查和构建、Vitest、持续集成和发版清单测试、Rust 格式检查、Clippy 和测试 |
| 桌面交互与持久化 | Windows 用 `pnpm run test:ui` 检查 WebView2、Tauri、SQLite 和重启。发布构建复测用 `pnpm run test:ui:release`。检查窄屏、暗色、键盘操作和保存失败后的恢复 |
| 共享控件 | `pnpm run test:controls`，影响客户端时补测对应页面 |
| 环境声、日历、明信片、皮肤或日签 | Windows 用 `node scripts/ui-test.mjs` 分别带 `--sounds-only`、`--calendar-only`、`--postcards-only`、`--skins-only` 或 `--posters-only` 做定向回归 |
| 日程、周计划与月年目标 | Windows 用 `node scripts/ui-test.mjs --schedule-only` 检查排期、关联、编辑冲突、窄屏、深色和重启。迁移与备份只使用测试库 |
| 专注分类、图表、目标 | Windows 用 `node scripts/ui-test.mjs --statistics-only` 验证计划带入、分类补记、周目标、日周月统计和重启。计算口径见 [statistics.ts](src/features/focus/statistics.ts) |
| 分类管理与岁时标星 | Windows 用 `node scripts/ui-test.mjs --management-only` 验证改名、选色、删除、草稿和目标联动、唯一重要日、取消、撤销、删除和重启 |
| 书皮、翻开与合上 | Windows 用 `node scripts/ui-test.mjs --jackets-only` 验证四个分区、原页重开、照片与计时。书皮对应关系见 [jackets.ts](src/features/notebook/jackets.ts) |
| 日签下载码 | `node scripts/ui-test.mjs --posters-only --test-download` 只用测试地址。再跑不带 `--test-download` 的日签回归验证默认构建。正式入口见[安装与发版](docs/updates.md#日签下载入口) |
| 桌面升级 | Windows x64 用 `pnpm run test:updates` 检查拒绝无效包、自动下载、确认重启和数据保留。与使用同一构建目录的其他桌面测试串行执行 |

评审时沿实际操作检查界面、权限、数据读写及出错后的行为。交付时说明改动、实测结果和未覆盖的平台。模拟视口、测试安装包和本地服务的结果要注明验证范围。

## 文档与发布范围

- [中文首页](README.md) 与 [英文首页](README.en.md) 同步维护平台、下载状态、命令和隐私说明。长说明放在 [使用指南](docs/guide.md) 和 [开发指南](docs/development.md)。更新用户可见功能后补 [版本记录](CHANGELOG.md)。
- 新资源先核对 [许可边界](NOTICE.md) 与 [素材来源](docs/assets.md)。锁文件变更需检查运行时许可与安装包随附声明。不要把构建环境路径、私有网页工程、客户信息、真实备份或发布凭据加入桌面仓库。
- 发版前阅读 [首发清单](docs/publish.md)，核对默认分支、版本、更新端点、对应源码、打包产物和历史范围。只运行任务授权的发布步骤。

## Git 提交规范

- 编写 Daybreak 代码时，按可独立检查的功能拆分，验证每一步后主动本地提交。用户当次指定的提交方式优先。推送与改写历史分别确认授权。
- 先检查 `git status --short --branch` 和已有差异。按文件或改动块暂存这次的内容，运行 `git diff --cached` 和 `git diff --cached --check` 核对补丁。保留其他人的未提交改动。
- 标题使用 `<gitmoji> <type>(<scope>): <summary>`。首个表情对应改动，括号和冒号用半角，冒号后留一个空格。整行含表情、类型、范围在内，最多 50 个中文字符或等效长度。用简体中文写清具体变化。
- 类型限 `feat` 新增功能、`fix` 修复缺陷、`docs` 文档、`style` 代码格式、`refactor` 重构、`perf` 性能优化、`test` 测试、`chore` 工具或仓库维护。
- 范围必填，指向实际模块或资产，例如 `plans`、`focus`、`journal`、`life`、`skins`、`storage`、`scripts`。
- 复杂变更在标题后空一行，正文用无序列表写明原因（WHY）和具体改动（WHAT）。交付时附实际提交号和验证结果。

```text
✨ feat(skins): 支持用本机照片制作手帐皮肤

- 用户希望打开手帐时看到自己喜欢的照片。
- 支持选择图片、调整位置与浓度，并保留原图文件。
```
