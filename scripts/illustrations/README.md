# 每日明信片原画

每组七幅，画布为 480 × 400，按 3 倍尺寸生成 1440 × 1200 WebP。原画、标题和短句均为 Daybreak 原创。画稿不会随应用执行。

- 在 `studio.mjs` 维护共用的画笔、固定随机种子和可复用物件，在各章按画面位置绘制。
- 每幅画在 `src/features/postcards/editions.json` 中有独立的编号、章节、标题和文字。已有编号会关联到用户过去的明信片与收藏，保留原序，在末尾追加新组。
- 从仓库根目录执行 `node scripts/print-postcards.mjs` 重绘全部，或附上 `p08 p09` 等编号仅重绘选中的图。脚本在离线无头浏览器里直接渲染 SVG，Windows 默认 Edge，其他平台默认 Chrome。
- 保留应用内的 `public/postcards` 成品，不要求终端用户安装绘图工具。
