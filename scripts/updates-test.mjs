// Native end-to-end test: two isolated NSIS installs, no production keys or accounts.
import './toolchain.mjs'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, unlink } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { verifyArtifact } from './release.mjs'
import { freshEndpoint } from './qa-webview.mjs'

assert.equal(process.platform, 'win32')
assert.equal(process.arch, 'x64')
const uuid = randomUUID().replaceAll('-', '')
const id = 'app.daybreak.upgradeqa' + uuid
const name = 'DaybreakQA' + uuid.slice(0, 12)
// Hosted runners may expose the user profile or Temp folder under an 8.3 alias.
const localData = await realpath(process.env.LOCALAPPDATA)
const temp = await realpath(tmpdir())
const folder = join(localData, name)
const exe = join(folder, name + '.exe')
const profile = join(localData, id)
const results = resolve('test-results/updates')
const base = JSON.parse(await readFile('src-tauri/tauri.conf.json', 'utf8'))
const bundle = resolve(process.env.CARGO_TARGET_DIR || 'src-tauri/target', 'debug/bundle/nsis')
const current = base.version
const next = current.replace(/\d+$/, n => String(Number(n) + 1))
assert(!existsSync(folder) && !existsSync(profile) && !existsSync(join(process.env.APPDATA, id)))
await mkdir(results, { recursive: true })
const work = await mkdtemp(join(temp, 'daybreak-updates-'))
const key = join(work, 'test.key')
let manifest, installer, nextPackage, oldPackage, child, browser, page
const calls = []
const feedPath = '/fixture/daybreak/releases/latest/download/latest.json'
const server = createServer((req, res) => {
  calls.push(req.url)
  if (req.url === feedPath && manifest) {
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(manifest))
  } else if (req.url.startsWith('/fixture/daybreak/releases/download/') && installer) {
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': installer.length })
    res.write(installer.subarray(0, 1024))
    setTimeout(() => res.end(installer.subarray(1024)), 350)
  } else {
    res.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const origin = 'http://127.0.0.1:' + server.address().port
const tauri = resolve('node_modules/@tauri-apps/cli/tauri.js')
async function build(version, pubkey) {
  const config = {
    productName: name, mainBinaryName: name, identifier: id, version,
    app: { windows: [{ ...base.app.windows[0], visible: false, title: name,
      additionalBrowserArgs: '--remote-debugging-port=0 --remote-debugging-address=127.0.0.1 --disable-background-timer-throttling --disable-renderer-backgrounding --mute-audio',
    }] },
    bundle: { createUpdaterArtifacts: true, publisher: name, windows: { nsis: { compression: 'zlib' } } },
    plugins: { updater: {
      pubkey, endpoints: [origin + feedPath], windows: { installMode: 'quiet' },
    } },
    ...(version === current ? {} : { build: { beforeBuildCommand: '' } }),
  }
  execFileSync(process.execPath, [tauri, 'build', '--ci', '--debug', '--bundles', 'nsis',
    '--config', JSON.stringify(config)], { stdio: 'inherit', windowsHide: true,
    env: { ...process.env, TAURI_SIGNING_PRIVATE_KEY: key, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '' } })
  const path = join(bundle, name + '_' + version + '_x64-setup.exe')
  const signature = (await readFile(path + '.sig', 'utf8')).trim()
  const bytes = await readFile(path)
  verifyArtifact(bytes, signature, pubkey, version)
  return { version, signature, bytes, path }
}

function offer(version, signature, content) {
  installer = content
  manifest = {
    version, notes: '更新手帐。原有计划和日记保存在本机。',
    platforms: { 'windows-x86_64': { url: origin + '/fixture/daybreak/releases/download/v' + version + '/setup.exe', signature } },
  }
}

async function connect(previous) {
  const marker = join(profile, 'EBWebView/DevToolsActivePort')
  const until = Date.now() + 45000
  let endpoint, lastError
  do {
    const value = await readFile(marker, 'utf8').catch(error => {
      if (error.code === 'ENOENT' || error.code === 'EBUSY') return ''
      throw error
    })
    endpoint = freshEndpoint(value, previous)
    if (endpoint) {
      try {
        browser = await chromium.connectOverCDP(endpoint, { timeout: 2000 })
        break
      } catch (error) {
        // The marker can precede the socket listener on a busy hosted VM.
        lastError = error
      }
    }
    await delay(150)
  } while (Date.now() < until)
  if (!browser?.isConnected()) {
    const stage = previous ? 'after upgrade' : 'on first launch'
    if (lastError) throw Error('Test WebView not reachable ' + stage, { cause: lastError })
    throw Error('No fresh test WebView marker ' + stage)
  }
  const context = browser.contexts()[0]
  page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 8000 })
  page.setDefaultTimeout(12000)
  await page.waitForURL(url => url.hostname === 'tauri.localhost')
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.locator('main.paper').waitFor()
  return endpoint
}

const button = label => page.getByRole('button', { name: label, exact: true })
async function openUpdates() {
  const downloaded = await page.locator('.settings-trigger .update-dot').isVisible()
  await button('设置').click()
  if (downloaded) assert.equal(await button('软件更新').getAttribute('aria-pressed'), 'true')
  else await button('软件更新').click()
}
const screenshot = name => page.screenshot({ path: join(results, name + '.png'), scale: 'css' })

try {
  execFileSync(process.execPath, [tauri, 'signer', 'generate', '--ci', '-w', key], { stdio: 'ignore' })
  const pubkey = (await readFile(key + '.pub', 'utf8')).trim()
  assert.notEqual(pubkey, base.plugins.updater.pubkey)
  oldPackage = await build(current, pubkey)
  nextPackage = await build(next, pubkey)
  // /NS avoids creating shortcuts. Product, registry, app data and exe are all unique.
  execFileSync(oldPackage.path, ['/S', '/NS'], { windowsHide: true, timeout: 60000 })
  assert.equal(await realpath(exe), exe)
  console.log('QA install', name, id)
  const env = { ...process.env }
  delete env.WEBVIEW2_USER_DATA_FOLDER
  delete env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
  child = spawn(exe, [], { windowsHide: true, stdio: 'ignore', env })
  const first = await connect()
  await button('翻开手帐').click()
  const title = page.locator('#plan-title')
  await title.fill('周末去书店')
  await title.press('Control+Enter')
  await button('添加计划').click()
  await title.fill('待续的草稿')
  await page.getByText('草稿已存本机', { exact: true }).waitFor()
  await openUpdates()
  await page.getByText('当前版本 v' + current).waitFor()
  const auto = page.getByRole('switch', { name: '自动检查并下载' })
  await auto.click()
  await button('检查更新').click()
  await page.getByText(/暂未找到公开的更新清单/).waitFor()
  await screenshot('missing')
  offer(current, oldPackage.signature, oldPackage.bytes)
  await button('重试').click()
  await page.getByText('已是最新版本').waitFor()
  await screenshot('current')
  for (const version of ['0.0.0', next + '-rc.1']) {
    offer(version, nextPackage.signature, nextPackage.bytes)
    await button('检查更新').click()
    await page.getByText('已是最新版本').waitFor()
    assert.equal(await button('下载更新').count(), 0)
  }
  offer(next, nextPackage.signature, nextPackage.bytes)
  manifest.platforms['windows-x86_64'].url = origin + '/other/repo/releases/download/v' + next + '/setup.exe'
  await button('检查更新').click()
  await page.getByText(/更新清单不适用于这台电脑/).waitFor()
  assert.equal(await button('下载更新').count(), 0)
  assert(calls.every(url => url === feedPath))
  // A valid older package advertised as new must also be rejected.
  offer(next, oldPackage.signature, oldPackage.bytes)
  await button('重试').click()
  await button('下载更新').click()
  await page.getByText(/未通过签名或版本校验/).waitFor()
  assert.equal(await button('重启并更新').count(), 0)
  const corrupt = Buffer.from(nextPackage.bytes)
  corrupt[1000] ^= 1
  offer(next, nextPackage.signature, corrupt)
  await button('重试').click()
  await button('下载更新').click()
  await page.getByText(/未通过签名或版本校验/).waitFor()
  await screenshot('rejected')
  assert.equal(await button('重启并更新').count(), 0)
  console.log('✓ missing feed, rollback, prerelease, wrong repository, mismatched version and changed bytes')
  offer(next, nextPackage.signature, nextPackage.bytes)
  await auto.click()
  await button('关闭设置').click()
  await page.locator('.settings-trigger .update-dot').waitFor({ timeout: 30000 })
  await openUpdates()
  await button('重启并更新').waitFor()
  await screenshot('ready')
  for (const width of [320, 370, 520]) {
    await page.setViewportSize({ width, height: 530 })
    await screenshot('ready-' + width)
    assert(await page.locator('.notebook').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  }
  await page.setViewportSize({ width: 1060, height: 800 })
  await auto.click()
  await button('关闭设置').click()
  await button('开始专注').click()
  await button('暂停').click()
  await button('继续').waitFor()
  await openUpdates()
  await page.getByText(/请先结束本次专注/).waitFor()
  assert(await button('重启并更新').isDisabled())
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.locator('html[data-theme="dark"]').waitFor()
  await screenshot('blocked-dark')
  await button('关闭设置').click()
  await button('结束并记录').click()
  await button('不记录').click()
  await button('开始专注').waitFor()
  await openUpdates()
  assert(await button('重启并更新').isEnabled())
  console.log('✓ restart blocked during paused focus, still ready when finished')
  const exited = once(child, 'exit')
  await button('重启并更新').click({ noWaitAfter: true }).catch(e => {
    if (!/closed|destroyed/i.test(String(e))) throw e
  })
  await Promise.race([exited, delay(20000, null, { ref: false }).then(() => { throw Error('Old version did not exit') })])
  await browser.close().catch(() => {})
  await connect(first)
  await page.getByText('周末去书店', { exact: true }).first().waitFor()
  assert.equal(await page.locator('#plan-title').inputValue(), '待续的草稿')
  await openUpdates()
  await page.getByText('当前版本 v' + next).waitFor()
  assert.equal(await page.getByRole('switch', { name: '自动检查并下载' }).getAttribute('aria-checked'), 'false')
  await button('检查更新').click()
  await page.getByText('已是最新版本').waitFor()
  await screenshot('restarted')
  console.log('✓ signed NSIS ' + current + ' → ' + next + ', automatic download, restart, plan, draft and preference')
} catch (error) {
  console.error('Fixture requests:', calls)
  if (page && !page.isClosed()) {
    console.error(await page.locator('body').innerText({ timeout: 1000 }).catch(() => ''))
    await screenshot('failure').catch(() => {})
  }
  throw error
} finally {
  server.close()
  server.closeAllConnections()
  if (browser) await browser.close().catch(() => {})
  if (child && child.exitCode === null) child.kill()
  // Only terminate a process started from this run's unique install path.
  assert(/^DaybreakQA[a-f0-9]{12}$/.test(name) && basename(folder) === name)
  if (existsSync(exe)) {
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      'Get-Process -Name $env:DAYBREAK_QA_NAME -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:DAYBREAK_QA_EXE } | Stop-Process; exit 0'],
    { env: { ...process.env, DAYBREAK_QA_EXE: exe, DAYBREAK_QA_NAME: name }, windowsHide: true })
  }
  const uninstall = join(folder, 'uninstall.exe')
  if (existsSync(uninstall)) {
    assert.equal(await realpath(uninstall), uninstall)
    assert.equal(dirname(folder), localData)
    assert(/^app\.daybreak\.upgradeqa[a-f0-9]{32}$/.test(id))
    execFileSync(uninstall, ['/S', '/DELETEAPPDATA'], { windowsHide: true, timeout: 60000 })
  }
  for (const path of [oldPackage?.path, nextPackage?.path]) {
    if (!path) continue
    assert.equal(dirname(path), bundle)
    assert(basename(path).startsWith(name + '_'))
    await unlink(path)
    await unlink(path + '.sig')
  }
  assert.equal(await realpath(work), work)
  assert.equal(dirname(work), temp)
  assert(basename(work).startsWith('daybreak-updates-'))
  await rm(work, { recursive: true, maxRetries: 5 })
}
