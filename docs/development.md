# Daybreak 开发与验收

[贡献指南](../CONTRIBUTING.md) · [工程计划](engineering.md) · [架构](architecture.md) · [协作约定](../AGENTS.md) · [发版](updates.md)

## 从源码启动

使用 Node.js 24、pnpm 12 和稳定版 Rust。按 [Tauri 2 环境说明](https://v2.tauri.app/start/prerequisites/) 配置系统依赖。Windows 标准环境使用 MSVC、Windows SDK 和 WebView2。macOS 需 Xcode 开发工具。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run desktop:trial
```

### 在 OpenIDEA 运行

打开包含 `package.json` 的 Daybreak 项目根目录，从右上角的运行配置选择 **Daybreak 桌面开发**，点击绿色运行按钮。要用独立数据试用时，选择 **Daybreak React 独立试用**。

常规开发入口与 `pnpm tauri dev` 等效，会加载项目配置的 Rust 工具链，再由 Tauri 启动前端和桌面窗口。无需另开 Vite。独立体验版开发使用 1432 端口，常规桌面开发用 1422 端口，单独的 `pnpm run dev` 只在 1420 端口提供网页预览，没有本机数据接口。自动检测的 `src-tauri: cargo run daybreak` 会跳过项目工具链设置和前端启动步骤。

常规桌面开发和原有本机试用版使用相同应用标识，改动数据前先备份。

| 命令 | 用途 |
| --- | --- |
| `pnpm run check` | React 类型检查与应用、控件预览构建，Vitest，持续集成和发版清单测试，Rust 格式检查、Clippy 和测试 |
| `pnpm run test:updates` | 在 Windows x64 上以隔离目录、临时密钥和本机服务器演练两版 NSIS 的安装、拒绝无效包、自动下载和重启 |
| `pnpm run release:stage --dry-run` | 离线预演。获准后去掉 `--dry-run`，同时触发两次独立的 GitHub Actions 打包 |
| `pnpm run release:collect <Windows编号> <Mac编号>` | 核对运行记录和三份附件，输出本机签名命令。不会签名或发布 |
| `pnpm run release:verify` | 发布后从原签名目录核对公开更新入口、安装包和签名。会匿名请求 GitHub 附件 |
| `pnpm run release:windows` | 使用本机更新密钥构建 Windows 安装包并校验签名，保存在 `artifacts/releases/v<版本>/`。不上传、不安装。后续 GitHub 发版见[操作说明](updates.md) |
| `pnpm run test:ui` | 在 Windows 上构建隐藏的独立测试应用，走真实 WebView2、Tauri 与 SQLite 路径，重启并核验，截图放入 `test-results/react/` |
| `pnpm run test:ui:release` | 使用独立的临时标识和发布构建，在隐藏窗口复测核心操作与重启 |
| `node scripts/ui-test.mjs --postcards-only` | 用独立测试库检查零缓存、单张、循环、分组、放大和触摸手势。模拟保存框返回值，逐像素核对 PNG，得到 `test-results/postcard-export.png`。在 `src-tauri` 下用 `cargo test --lib poster::tests::round_trip_rendered_postcard -- --ignored --exact` 验证同一张图的解码与实际写入。 |
| `node scripts/ui-test.mjs --postcards-only --live-photos` | 可选的实网测试。恢复连接后检查七天照片、离线重开及缓存摄影大图的导出。在 `src-tauri` 下用 `cargo test --lib poster::tests::round_trip_rendered_photo -- --ignored --exact` 验证摄影样图的解码与写入。 |
| `node scripts/ui-test.mjs --posters-only` | 以虚构记录检查预览、隐私与分页。样图在 `test-results/posters/` |
| `pnpm run build:windows:trial` | 生成 `artifacts/windows-x64/Daybreak-<版本>-trial`，核对体验版标识和六档 Windows 图标 |
| `pnpm run update:windows` | 构建并校验常用版，更新 `artifacts/windows-x64/Daybreak` 及桌面快捷方式。程序有变化时，保留带版本和时间的旧目录。不会启动应用或更改手帐数据。 |
| `pnpm run build:windows` | 在 Windows x64 上只生成带 `-react` 后缀的版本目录，供分发和检查 |
| `pnpm tauri build --debug --no-bundle` | 生成嵌入界面的调试程序，用于桌面环境验证 |

首次构建会下载依赖。两套依赖各自锁定在 `pnpm-lock.yaml` 和 `src-tauri/Cargo.lock`。Windows 开发机也可以通过不提交的 `.tools/` 使用已配置的局部 GNU 工具链。缺少本地选项时使用系统工具链。构建产物、个人数据库、缓存与原始测试结果都不入库。

## 代码导航

- `src/features/schedule/` 管理日程的时间范围、周排期、待安排与目标。通过 `src/platform/schedule.ts` 调用主窗口命令。数据库 v7 不可降级，迁移和恢复只用隔离测试库。
- `src/features/plans/` 管理编辑、草稿、日期与提交状态。组件通过 `src/platform/plans.ts` 访问本机。
- `src/features/focus/`、`journal/`、`life/`、`notebook/`、`skins/` 维护各自的业务规则，通过 `usePage.ts` 和 `src/platform/pages.ts` 读写版本化记录。
- `src/features/postcards/` 管理选图、摄影目录与缓存。`src/features/share/` 将明确选择的内容排成日签。`src/features/life/holidays.ts` 保存年度放假与补班表。
- `src-tauri/src/` 放置命令、领域规则与存储。所有计划写入均经过事务与版本检查。
- `tests/` 和 `src-tauri/src/tests.rs` 是前后端测试。`scripts/ui-test.mjs` 是 Windows 进程重启测试。
- [检查流程](../.github/workflows/check.yml)验证 Windows 与 macOS。[发版流程](../.github/workflows/release.yml)在指定的公开仓库接收版本标签或手动发版指令。

## 维护说明用图

首页展示由独立测试手帐生成。Windows 上在桌面测试完成后运行

```sh
pnpm run test:ui
pnpm run docs:images
```

测试使用独立数据目录、虚构事项和样例日记。生成器只读取固定的 14 个测试输出，校验画幅再写入 [docs/images](images/)。请在提交前逐张检查内容、字体、日期、通知遮挡和来源。只提交选定的 WebP 展示图，`test-results/`、个人图片和原始手帐始终留在本机。

## 定向检查

| 改动 | 运行命令 |
| --- | --- |
| 首页、贡献文档、发布范围及许可 | `pnpm run check:public` |
| 专注环境声 | `node scripts/ui-test.mjs --sounds-only` |
| 日周月年、待安排、关联目标、改期和重启 | `node scripts/ui-test.mjs --schedule-only`，加 `--release` 可复测发布构建 |
| 专注分类、日周月统计与每周目标 | `node scripts/ui-test.mjs --statistics-only` |
| 分类管理、计时与目标联动、岁时重要日、取消与重开 | `node scripts/ui-test.mjs --management-only` |
| 书皮、合上与原页重开 | `node scripts/ui-test.mjs --jackets-only` |
| 八种纸张、照片取景、封面联动与低窗口 | `node scripts/ui-test.mjs --skins-only` |
| 年历与节假日 | `node scripts/ui-test.mjs --calendar-only` |
| 控件演示 | `pnpm run test:controls` |
| 原生依赖清单 | 按[素材说明](assets.md)准备四个目标的缓存，然后运行 `node scripts/native-notices.mjs --check` |

已安装 Rust 的系统无需项目私有工具。仓库中不保存机器路径、密钥或本机编译器。重新分发分支时应替换应用标识、更新源、签名配置和品牌，避免覆盖其他人的手帐或接收错误渠道的升级。
