# Daybreak 控件试用

## 运行

在仓库根目录执行 `pnpm install --frozen-lockfile --ignore-scripts` 安装锁定的依赖。然后任选一种方式打开。

- **开发调试**　在 OpenIDEA 选择「Daybreak 控件预览」，或执行 `pnpm controls`，访问 <http://127.0.0.1:1423/controls/>。
- **离线试用**　执行 `pnpm build:controls`，双击 `artifacts/controls/index.html`。文件包含样式、脚本、字体、插画与许可声明，可单独复制。

`pnpm desktop` 启动 React 桌面程序，会使用本机手帐。`pnpm desktop:trial` 另开一份独立的试用手帐。控件预览只在当前页面内记录改动，刷新即重置。专注计时沿用 [timer.ts](../src/features/focus/timer.ts) 的计算逻辑。铃声与桌面通知仅展示控件状态，不播放声音、不请求权限，也不调用 Tauri 或数据库。

## 试用顺序

1. 选「默认」，输入计划和便签，点「保存」。继续修改再点「取消」，检查是否恢复上次保存的文字。试试清空计划名称后保存。
2. 选择时长，开始专注，再暂停和继续。切换历法与提醒方式，打开「侧页抽屉」核对计划和偏好。
3. 用 Tab、方向键和 Esc 试用选择器、对话框与抽屉，留意关闭后焦点落在哪里。
4. 切换日夜模式。顶部状态栏可固定展示悬停、按下、聚焦与禁用外观，切回「默认」体验真实操作。

## 自动检查

- `pnpm test:controls` 重新构建，使用 Playwright 离线打开上述 HTML。Windows 默认调用本机 Edge，其他平台默认使用 Chrome。可设置环境变量 `CONTROLS_BROWSER=chrome` 指定 Chrome。截图写入 `artifacts/controls-shots/`，其中 `light-actions*` 与 `dark-actions*` 是两倍像素的按钮特写。触屏视口用浏览器模拟。
- `pnpm check` 检查两个前端的类型和构建，运行前端单元测试及 Rust 检查。React 桌面程序的独立测试库回归另用 `pnpm test:ui`。

## 维护

- 颜色、字阶、焦点和间距在 [tokens.css](src/tokens.css) 维护。排版参考[社区整理的 Apple 设计分析](https://github.com/VoltAgent/awesome-design-md/blob/main/design-md/apple/DESIGN.md)，用字重和留白呈现层次，主色留给主要操作。海岸插画在 [Coast.tsx](src/Coast.tsx)。
- 按 [shadcn/ui 手动接入说明](https://ui.shadcn.com/docs/installation/manual) 和 [Button 源码](https://ui.shadcn.com/r/styles/new-york-v4/button.json) 适配本地控件。[输入与选择](src/components/ui/fields.tsx)和[浮层](src/components/ui/layers.tsx)复用 [Radix Primitives](https://www.radix-ui.com/primitives) 的交互能力。保留 [MIT 声明](assets/LICENSE-shadcn.txt)。
- 正文复用原手帐的 Noto Sans SC。标题使用 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 可变字体，按现有 `src/assets/notosc-ui.woff2` 字符集用 fontTools 4.69.1 生成 WOFF2 子集，保留可变字重。见 [OFL 声明](assets/OFL-NotoSerifSC.txt)。
