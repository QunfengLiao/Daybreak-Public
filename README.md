<p align="center">
  <img src="src-tauri/icons/128x128.png" width="76" height="76" alt="读书的黑猫">
</p>
<h1 align="center">Daybreak</h1>
<p align="center"><strong>一天一页的手帐，写计划，也写生活。</strong></p>
<p align="center">离线可用 · 本机保存 · 无需注册</p>
<p align="center"><a href="README.en.md" lang="en">English</a> · <a href="docs/guide.md">使用指南</a> · <a href="CHANGELOG.md">版本记录</a> · <a href="CONTRIBUTING.md">一起开发</a></p>

<p align="center">
  <img src="docs/images/today.webp" width="62%" alt="左页的四件事已完成，右页贴着一张蓝鲸明信片">
  <img src="docs/images/done.webp" width="35%" alt="同一张明信片生成的日签，仅显示完成进度 4/4">
</p>
<p align="center"><em>今天做完了 4 件事。分享进度，把细节留给自己。</em></p>

## 从今天这一页开始

早上打开 Daybreak，先给最重要的一件事标颗星。点「开始专注」，小船就跟着时间往前走。晚上翻到「手记」，贴张照片，写几句话。没做完的事可以留到明天，今天这一页仍会原样保留。

| 想做的事 | 打开哪里 |
| --- | --- |
| 把脑子里的事先记下来 | **日程**　按 `N` 新建，回车连续记。点「安排明天」带上便签。 |
| 安安静静读一会儿书 | **心流**　设定时长，选一段细雨声，让置顶小窗陪你读完这一章。 |
| 看这周时间花在哪儿 | **心流 → 专注记录**　按分类查看每日占比、每周投入和月度趋势，也能给自己定每周目标。点分类菜单的「管理分类」可改名、换色或删除，已记时长保留。 |
| 找回上次旅行那天 | **手记**　按日期或关键词翻找，点顶栏「周回顾」可以看一周的记录。 |
| 记住妈妈的农历生日 | **岁时**　生日每年重算，纪念日可显示相伴天数，也能给旅行倒数。点星标可固定一个重要日，随时更换。 |

## 把想分享的部分做成日签

<p align="center">
  <img src="docs/images/journal.webp" width="23%" alt="电车插画和一篇巷口小黑猫的日记">
  <img src="docs/images/birthday.webp" width="23%" alt="妈妈的生日还有 12 天">
  <img src="docs/images/together.webp" width="23%" alt="在一起的第 520 天">
  <img src="docs/images/trip.webp" width="23%" alt="去看海的 27 天倒计时">
</p>

计划、日记和岁时里的日子都可以生成图片。挑一张插画或自己的照片，选纸上手帐、电影画幅或杂志封面。确认预览后，复制图片或保存为 PNG。支持 3∶4、9∶16 和正方形，长文可以分页。应用不会代你发布。

下载页开放前，日签不带二维码。开放后，仍由你决定要不要在这次分享的图片上附下载码。

<details>
<summary><strong>翻看八套纸张</strong>　从春日来信到松林夜读</summary>

<p align="center">
  <img src="docs/images/paper-paper.webp" width="23%" alt="纸上手帐">
  <img src="docs/images/paper-petal.webp" width="23%" alt="春日来信">
  <img src="docs/images/paper-coast.webp" width="23%" alt="海盐蓝调">
  <img src="docs/images/paper-lilac.webp" width="23%" alt="紫藤手笺">
</p>
<p align="center">
  <img src="docs/images/paper-editorial.webp" width="23%" alt="杂志原版">
  <img src="docs/images/paper-poster.webp" width="23%" alt="瑞士海报">
  <img src="docs/images/paper-cinema.webp" width="23%" alt="电影暗房">
  <img src="docs/images/paper-forest.webp" width="23%" alt="松林夜读">
</p>

点左上角「合上手帐」，书会落在晨光里的木桌上。点书接着看刚才那一页，点日签直达今天。右侧「换封面」可以固定喜欢的书皮、用自己的照片，或收起桌面日签。八套纸张各有自己的页脚，49 张每日插画随应用离线提供。

</details>

## 获取和试用

**0.7.0 · 发布准备中**　目前没有公开安装包。首发计划支持 Windows x64 和 macOS。现阶段以 Windows 实机验证为主，界面使用简体中文。已有手帐请先看[备份与升级](docs/guide.md#打开与升级)。

从源码试用需要 Node.js 24、pnpm 12、稳定版 Rust 和 [Tauri 2 的系统依赖](https://v2.tauri.app/start/prerequisites/)。在仓库根目录运行

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run desktop:trial
```

试用版有自己的数据目录，重开后保留试用记录。`pnpm run desktop` 会打开常用版手帐。开发和测试前请先读[贡献指南](CONTRIBUTING.md)。

## 数据在你手里

计划、日记和照片保存在本机。数据库和导出的备份文件都未加密。开启「每日摄影」后才会从 Flickr 下载照片。正式安装版默认向 GitHub 检查并下载更新，可以在「设置 → 软件更新」中关闭。详见[数据与联网说明](PRIVACY.md)。

## 一起做 Daybreak

[参与贡献](CONTRIBUTING.md) · [协作约定](AGENTS.md) · [架构](docs/architecture.md) · [安全反馈](SECURITY.md) · [安装与发版](docs/updates.md)

桌面源码采用 [MPL-2.0](LICENSE)。[品牌与配图使用说明](NOTICE.md)和[第三方素材清单](docs/assets.md)列出了标识、字体、插画、提示音及依赖的适用范围。
