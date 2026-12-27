# 数据与联网说明 · Privacy

Daybreak 可以离线使用，不需要 Daybreak 账号。计划、日记、专注和重要日子默认留在本机。应用没有云同步，换设备前请备份。

## 哪些操作会离开这台设备

| 操作 | 默认状态 | 会发生什么 |
| --- | --- | --- |
| 写计划、专注计时、写日记、计算日期 | 本机处理 | 手帐内容写入本机 SQLite。专注环境声从应用内置录音播放，不连接录音网站，也无需麦克风。明信片选择、个人相册、自建分组、每周安排和环境声偏好由本机 WebView 保存，不随手帐备份导出。 |
| 检查更新 | 正式安装版默认开启 | 打开手帐后检查 GitHub Releases，按系统和架构选择更新包，下载并验签。重启安装需要用户确认。在「设置 → 软件更新」可关闭自动检查与下载。便携版和独立体验版不接收此自动更新。 |
| 每日摄影 | 默认关闭 | 选择后从 Flickr 下载公开目录中指定的照片，预存约一周。离线时可浏览缓存的摄影，没有缓存时可重试或另选本地图。 |
| 每日一句 | 本机处理 | 从内置短句中按月日选取，显示偏好保存在本机。仅在点击短句时将该句复制到系统剪贴板。 |
| 保存明信片图片 | 用户操作 | 从本机图片导出整张 PNG，包括相框裁掉的部分。不会附带计划、日记或原文件路径。保存位置由你选择。 |
| 保存日签、复制图片或备份 | 用户操作 | 保存到所选位置或系统剪贴板。程序不会替你在社交平台发帖。同步盘和跨设备剪贴板可能由系统或其他程序同步。 |
| 桌面通知、系统快捷键、Windows Hello | 按需开启 | 由操作系统处理。专注通知不显示计划标题。Windows Hello 用于控制个人记录页面的访问。 |

更新和摄影请求不需要上传手帐正文、计划标题或私人照片。网络服务仍可能看到 IP 地址、请求时间和请求的文件。打开外部链接后适用对应服务的政策。

## 保护本机资料

- **本机数据库和 .daybreak 备份没有加密。** 应用内遮挡和身份验证无法保护其他程序直接读取文件。请使用受保护的系统账号和存储位置。
- Windows 常用手帐在 `%APPDATA%\app.daybreak.notebook`，独立体验版在 `%APPDATA%\app.daybreak.continuity`。明信片缓存使用对应标识下的本机 WebView 存储，可能与 SQLite 分开。开发实例的网页来源与安装版也可能不同。
- 从 0.8.0 起，待安排事项、周计划、目标及年度照片保存在本机数据库，可随手帐导出。新结算的计划专注会保留关联编号。周版式偏好只留在本机 WebView。日程功能不增加联网请求。
- [备份范围](docs/guide.md#打开与升级)不包含所有资料。清理缓存、更换电脑或回退旧版前，请额外保存照片、日签和需要保留的本机内容。
- 分享预览默认隐藏计划条目、日记原文、日子原名和私人照片。发送前还要核对日期、配图、标题和自己输入的配文。
- 下载开放后，「附下载二维码」每次打开日签时默认关闭。二维码由本机绘制，只含固定下载页地址，不含身份标识、分享编号或手帐内容。制图不访问下载页，接收者扫码打开网页时才会向网站发起请求。
- 反馈故障时请用虚构记录复现。涉及意外泄露或未经授权访问时，按[安全反馈](SECURITY.md)私下报告。

## In English

Daybreak stores notebook entries locally. There is no Daybreak account or built-in cloud sync. **The local database and exported backups are not encrypted.** Windows Hello, where available, gates access to a screen. It does not encrypt the underlying files.

Starting with 0.8.0, backups can include undated tasks, weekly plans, goals, year photos and references from focus records to tasks. The weekly layout preference stays in the local WebView. Planning adds no network requests.

The installed app checks GitHub Releases and downloads available updates by default. You can disable this in **设置 → 软件更新**. Daily Photography is optional and downloads images from Flickr. Neither feature needs journal entries, task titles or personal photos. Hosts may see connection metadata and requested files.

Sharing creates a local image or a clipboard copy. You decide where to send it. Check your preview and your operating system’s clipboard and folder sync settings. Keep original photos separately. Backups omit some data, including drafts, active timers, personal cycle records and the postcard album.

The optional download QR code starts off each time. It contains only the public download URL, with no identifiers or entries. Rendering it is offline. Opening the link contacts the website.
