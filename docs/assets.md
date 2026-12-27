# 素材与依赖来源 · Asset inventory

项目源码适用 [MPL-2.0](../LICENSE)。应用图形和标识见 [NOTICE](../NOTICE.md)。以下清单区分源代码、项目自带内容和第三方材料，保留各自的许可文本。

| 内容 | 仓库位置和来源 | 随包声明 |
| --- | --- | --- |
| 读书小黑猫 | [SVG 源稿](../assets/daybreak.svg) 与 [各平台图标](../src-tauri/icons/) | Daybreak-notice.txt |
| 晨光书桌 | [木桌背景](../src/assets/morning-light.webp) 由 OpenAI 图像工具为 Daybreak 生成，保留原尺寸并编码为 WebP。书皮、日签、印章和文字由应用绘制 | 图形见 Daybreak-notice.txt，代码按 MPL-2.0 |
| 每日插画 | [绘制脚本](../scripts/illustrations/README.md) 和 [49 张离线画面](../public/postcards/)，编号见 [editions.json](../src/features/postcards/editions.json) | Daybreak-notice.txt |
| 每日一句 | [短句日历](../src/features/postcards/almanac.ts) 内置为 Daybreak 编写的 366 条中文短句，无第三方摘录或联网接口 | 随源码按 MPL-2.0 |
| 初版风景和皮肤 | [灯塔](../src/assets/beacon.svg)、[湖畔](../src/assets/lake.svg)、[山脊](../src/assets/ridge.svg)。[八套皮肤](../src/features/skins/) 和 [页脚绘制代码](../src/components/BookplateArt.tsx) | 图形见 NOTICE，代码按 MPL-2.0 |
| 心流插画 | [灯塔与帆船](../src/features/focus/Seascape.tsx) 和[纸张风景](../src/features/focus/FocusArt.tsx)，均由应用内的 SVG 代码绘制 | 随源码按 MPL-2.0 |
| 专注提示音 | [生成脚本](../scripts/make-chime.mjs) 直接合成 [PCM 文件](../src/assets/chime.wav)。不使用外部录音 | 随源码按 MPL-2.0 |
| 环境声 | [离线录音](../src/assets/ambience/) 与[播放器](../src/features/focus/ambience.ts)。来源和处理见下表 | 录音按 CC0 1.0，来源随 Daybreak-assets.txt 分发 |
| 说明用图 | [展示图](images/) 来自使用虚构内容的独立桌面测试，未读取个人手帐 | Daybreak-notice.txt |
| 正文字体 | [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc)，`src/assets/notosc-ui.woff2` | [OFL-NotoSansSC.txt](../public/OFL-NotoSansSC.txt) |
| 展示字体 | [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，`controls/assets/notoserif.woff2` | [OFL-NotoSerifSC.txt](../controls/assets/OFL-NotoSerifSC.txt) |
| 手写字体 | [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 的 TTF 与三个 `ink*.woff2` 字形子集，[Caveat](https://github.com/googlefonts/caveat) 的 `caveat.woff2` | [OFL.txt](../public/OFL.txt) |
| 操作图标、共享控件 | Lucide、shadcn/ui | [LICENCE-lucide.txt](../public/LICENCE-lucide.txt) 和 [LICENSE-shadcn.txt](../controls/assets/LICENSE-shadcn.txt) |
| 农历换算 | [lunar-javascript 1.7.9](https://github.com/6tail/lunar-javascript) 派生的[农历年表](../src/features/life/yearCodes.ts) | [LICENSE-lunar.txt](../public/LICENSE-lunar.txt) |
| 前端运行时 | [pnpm 锁文件](../pnpm-lock.yaml) 固定版本，Vite 汇总进入产物的第三方许可 | licenses.md |
| 原生运行时 | [Cargo 锁文件](../src-tauri/Cargo.lock) 固定版本，按 Windows 和 macOS 目标列出依赖与对应文本 | [LICENSE-native.txt](../public/LICENSE-native.txt) |

### 专注环境声 · Field recordings

以下原录音由作者在 Freesound 按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，2026-12-26 核对。取自对应页面的高质量 MP3 试听文件。节选后削减低频杂声，调整响度和峰值，转为 44.1 kHz、128 kb/s 双声道 MP3。播放器在本机首尾交叠两秒。运行时无需连接 Freesound。

| 文件 | 原录音与录音者 | 起点与长度 |
| --- | --- | --- |
| [细雨](../src/assets/ambience/rain.mp3) | [Soft Rain in Forest Raindrops fall on leaves](https://freesound.org/people/Borgory/sounds/678435/) · Borgory | 第 43 秒起，96 秒 |
| [海浪](../src/assets/ambience/sea.mp3) | [beach_waves.mp3](https://freesound.org/people/3bagbrew/sounds/59564/) · 3bagbrew | 第 7 秒起，100 秒 |
| [鸟鸣](../src/assets/ambience/birds.mp3) | [Morning birds 1.WAV](https://freesound.org/people/Sandermotions/sounds/275989/) · Sandermotions | 第 1 秒起，51 秒 |
| [炉火](../src/assets/ambience/fire.mp3) | [(binaural) fire crackling](https://freesound.org/people/yfjesse/sounds/734248/) · yfjesse | 第 34 秒起，92 秒 |

[节气日期](../src/features/postcards/terms.ts) 取自香港天文台公历与农历对照表，采用 UTC+8。[放假和补班日期](../src/features/life/holidays.ts) 按国务院办公厅当年通知维护。更新时保留年份、来源及适用范围。

## 联网摄影

[摄影目录](../src/features/postcards/photography.json) 列出作者、原始页面、标题、下载位置与校验值。应用内置插画，默认不下载摄影作品。用户启用「每日摄影」后才从 Flickr 获取照片，由本机校验并缓存。源码与安装包不内嵌这批照片。

2026 年 12 月 26 日核对的 56 个原始页面均标明 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。该记录说明当时的页面标注，不能证明上传者拥有所有权利，也未覆盖肖像或商标等其他权利。新增或替换照片时应复核原始页面与内容，保留作者、来源和校验信息。发现来源有争议时先暂停使用该条目。

The optional Flickr catalog contains attribution and verification metadata for 56 works marked CC0 on the source pages on 26 December 2026. No third-party photographs are bundled. Other rights, such as privacy and trademark rights, may still apply. See `photography.json` for each original page.

## 维护这份清单

- 日签二维码使用 [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator)（MIT）在构建时生成固定点阵。[jsQR 1.4.0](https://github.com/cozmo/jsQR)（Apache-2.0）只用于测试解码。两者都是开发依赖，客户端绘图不调用远程服务。
- 替换字体时保留上游声明和保留字体名称条款，重新核对字形覆盖。系统回退字体不随程序分发。
- 重新生成提示音用 `node scripts/make-chime.mjs`。更换本机插画时保持既有编号，避免破坏收藏。
- Rust 依赖变更后，先在 `src-tauri` 对 `x86_64-pc-windows-gnu`、`x86_64-pc-windows-msvc`、`aarch64-apple-darwin`、`x86_64-apple-darwin` 分别执行 `cargo fetch --locked --target <目标>`。回到仓库根目录执行 `node scripts/native-notices.mjs` 并审阅生成的文本。可加 `--check` 离线比对。生成器只统计直接和间接运行时依赖，排除构建、测试和过程宏。
- 个别 crate 的发布包没有附带仓库级声明，补充文本在 [scripts/notices](../scripts/notices/)，原始版本链接保留在生成清单中。更新这些依赖时必须重新核实。核对依赖元数据不能代替对新增二进制、系统组件或第三方素材分发条件的审核。
