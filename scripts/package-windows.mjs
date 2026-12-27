import './toolchain.mjs'
import { notices } from './notices.mjs'
import { trial } from './edition.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

assert.equal(process.platform, 'win32')
assert.equal(process.arch, 'x64')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
assert.match(version, /^\d+\.\d+\.\d+$/)
const native = JSON.parse(await readFile('src-tauri/tauri.conf.json', 'utf8'))
assert.equal(native.version, version, 'The Tauri and frontend versions must agree')
const crate = await readFile('src-tauri/Cargo.toml', 'utf8')
assert.equal(crate.match(/^version = "([^"]+)"/m)?.[1], version, 'The Rust and frontend versions must agree')
const isolated = process.argv.includes('--trial')
const edition = isolated ? trial : { identifier: 'app.daybreak.notebook', mainBinaryName: 'daybreak' }
const output = resolve('artifacts/windows-x64/Daybreak-' + version + (isolated ? '-trial' : '-react'))
execFileSync(process.execPath, [
  resolve('node_modules/@tauri-apps/cli/tauri.js'), 'build', '--no-bundle',
  ...(isolated ? ['--config', JSON.stringify(edition)] : []),
], { stdio: 'inherit' })
const release = resolve(process.env.CARGO_TARGET_DIR || 'src-tauri/target', 'release')
await mkdir(output, {recursive: true})
await copyFile(join(release, edition.mainBinaryName + '.exe'), join(output, 'Daybreak.exe'))
const exe = await readFile(join(output, 'Daybreak.exe'))
assert(exe.includes(edition.identifier), 'Unexpected data directory in packaged application')
if (isolated) {
  assert(!exe.includes('app.daybreak.notebook') && !exe.includes('app.daybreak.reacttrial'),
    'Trial must not reuse an existing notebook identifier')
}
// Windows Explorer and the taskbar may choose different icon resources. Check
// the actual executable, including the smallest sizes, before handing it over.
const ico = await readFile('src-tauri/icons/icon.ico')
const sizes = []
for (let i = 0; i < ico.readUInt16LE(4); i++) {
  const start = 6 + i * 16
  const size = ico[start] || 256
  const length = ico.readUInt32LE(start + 8)
  const offset = ico.readUInt32LE(start + 12)
  assert(length && offset + length <= ico.length && exe.includes(ico.subarray(offset, offset + length)),
    'Missing Windows icon ' + size + ' px')
  sizes.push(size)
}
assert.deepEqual(sizes.sort((a, b) => a - b), [16, 24, 32, 48, 64, 256])
const loader = 'WebView2Loader.dll'
if (existsSync(join(release, loader))) await copyFile(join(release, loader), join(output, loader))
for (const [file, name] of notices) await copyFile(file, join(output, name))
const photos = JSON.parse(await readFile('src/features/postcards/photography.json', 'utf8'))
await writeFile(join(output, '摄影来源.txt'), [
  'Daybreak · 每日摄影',
  '由用户选择「每日摄影」后，从 Flickr 下载目录中的照片。中文标题为手帐内的展示名称。',
  'CC0 1.0  https://creativecommons.org/publicdomain/zero/1.0/',
  '',
  ...photos.map(p => [p.chapter + ' · ' + p.title, p.author, p.source].join('    ')),
].join('\r\n'), 'utf8')
await writeFile(join(output, '使用说明.txt'), [
  'Daybreak ' + version + ' · Windows x64 ' + (isolated ? '独立体验版' : '本地开发版'),
  '请保留同一文件夹中的所有文件，解压后双击 Daybreak.exe。需要 Microsoft Edge WebView2 运行环境。',
  isolated ? '独立体验版不接收常用版更新。' : '这是便携版。安装一次官方安装包后，请从安装版的「设置 → 软件更新」接收新版本。',
  isolated
    ? '请先退出 0.5.0 独立体验版。本版沿用它的手帐。首次使用会看到封面，重开直达今天。原版和更早 React 试用版仍是各自独立的手帐。'
    : '打开前请先退出旧版，并完整复制原数据目录。此版自动升级数据库，旧版无法直接打开升级后的数据库。',
  '',
  '今天先做什么',
  '在「日程」按 N 新建计划，回车可连续写。点图钉设为当日重点，点圆圈完成。误勾可点「撤销」或再次点圆圈。',
  '日程可切换日、周、月、年。「待安排」先收下还没定时间的事。周页点「安排」或拖到日期，点「移到下周」只转移勾选的计划。',
  '日页点计划旁的日历可以改期、拆分、重复或关联月目标。月目标可关联年度心愿。点年度照片或寄语编辑扉页。',
  '计划的草稿按日期保存在本机。离开前看一眼保存状态。点「还有几件」在原处展开清单。',
  '点击时长后再开始专注。可把计时放在置顶小窗，暂停、继续或返回。计时结束不会自动勾选计划。',
  '在计划或心流里选择分类。点「管理分类」可改名、选颜色或删除。删除后计划与记录转为未分类，保留时长并移除该分类的目标。「专注记录」可查看日、周、月统计，修改记录的分类并设定每周目标。设好后可在「心流」查看本周进度，点一下即可打开周统计。',
  '「心流」风景随纸张和深浅模式变化。计时中也能换肤，帆船继续显示当前进度。照片专属皮肤只借用配色。',
  '在「心流」计时器下选择细雨、海浪、鸟鸣或炉火。四段实录可离线播放，试听 6 秒不会启动计时。环境声默认关闭，随计时播放或暂停，到点提醒单独设置。',
  '点「安排明天」挑一件未完成的事，写下明早从哪里接着做。右箭头直接翻页。',
  '按 Ctrl + Alt + N 打开快速记录，按 Ctrl + K 打开常用。系统全局快捷键需到「常用」自行开启。',
  '',
  '把这一天留住',
  '在纸面空白处左右拖动或按方向键翻日，点年月打开月历。第一页往前是封面。',
  '点左上角「合上手帐」回到晨光书桌。点书回到原页，点日签直达今天。「换封面」可固定喜欢的书皮、使用照片或隐藏桌面日签。',
  '「皮肤 → 用自己的照片」可仅换明信片、制作个人专属皮肤或设置照片背景。背景铺满日程右页，窄窗口向下滚动就能看到照片，明信片可展开。拖动照片调整取景，先看「预览整页」，点「应用皮肤」才会保存。',
  '专属皮肤会从照片取色，横竖图都能用。可选「同步到手帐封面」，取消同步即可找回原封面。待安排、周计划、目标、年度扉页或带计划编号的专注记录需 v7 备份，管理过分类或已指定重要日时至少需要 v6，专注分类、周目标或固定书皮至少需要 v5 备份，需用支持该格式的版本恢复。',
  '周历与月历标注中国大陆 2025 至 2027 年放假「休」及调休上班「班」。其他年份等年度安排更新。',
  '点「日程」相框旁的「本周」「下周」看七天预览。每日精选在周一换系列。点图名打开「明信片册」选图、收藏、翻年册。手动换图只改当天。',
  '相框下的「每日一句」随书页日期更换，点文字可复制。在「明信片册 → 换图方式」里可以关闭或重新显示。',
  '点图片看大图，再点放大，拖动查看细节。大图里左右翻看不改当天的图片，按 Esc 返回。点「保存图片」可把本机缓存的完整画面存为 PNG。',
  '在「选图」点「新建分组」，选择插画或添加自己的照片，用箭头排序。保存后可安排本周或下周，也可在「换图方式」选择长期轮换。删除分组保留相册照片。',
  '开启「每日摄影」后从 Flickr 的 56 张精选照片中预存 7 天。相框循环已缓存的摄影，没有缓存可联网重试。来源见「摄影来源.txt」。',
  '在「手记」写日记，可以配一张照片，停笔后自动保存。退出前确认保存状态。点「日记目录」按关键词或日期找回。',
  '点顶栏「周回顾」可以翻回某天的计划、日记和专注记录。',
  '「岁时」可记公历或农历的日子。点星标可固定一个重要日，换星保留原日子与提醒。打开「月信 → 提醒与隐私」可把入口名称改为「个人记录」。',
  '在支持的 Windows 11 电脑上可选择通过 Windows Hello 查看个人记录。更改保护需验证，应用内保护不会加密文件。',
  '',
  '分享一张日签',
  '「日程」「手记」和「岁时」里的每个日子旁都有分享图标。默认隐藏事项名称、日记原文、日子原名和私人照片。',
  '选「纸上手帐」「电影画幅」或「杂志封面」，调整画幅、配图和取景。可以勾选要公开的内容，也可直接改写标题和配文，不影响原记录。',
  '岁时日签可选记录日、对应日期或不显示日期。生日日期使用下一次生日。请确认预览后再分享。',
  '「复制图片」复制当前页。「保存图片」写出 PNG。已有同名图片时请换文件名。长文可逐张保存，也可以选文件夹一次保存最多 20 张。',
  '图片在本机生成，可自行发到小红书、朋友圈等平台。Daybreak 不会自动发布。',
  '',
  '本机数据与备份',
  '数据位置为 %APPDATA%\\' + edition.identifier + '\\daybreak.sqlite3。无云同步，本机数据库与导出文件均未加密。',
  '点「日程」底部的保存状态或「设置 → 备份与恢复」可导出 .daybreak 文件。每日备份默认关闭，选好文件夹后立即保存一份。',
  '补回只填空缺的日期、未定日期事项、目标、扉页和分区，完成后请重开软件。计划草稿、进行中的专注、常用入口、个人记录和设备设置不随备份导出。',
  '明信片的选择、收藏、年册、独立相册、分组和每周安排仅保存在本机 WebView 数据中，不随手帐备份导出。请另外保管原照片和日签图片。',
  '退出软件后可复制整个手帐数据目录。明信片另存于 %LOCALAPPDATA%\\' + edition.identifier + '，清理应用缓存前请留意。',
  '退出后不在后台计时提醒。此版本未签名，仅供本机试用，重要资料请另存副本。',
].join('\r\n'), 'utf8')
console.log(output)
