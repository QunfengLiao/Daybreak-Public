// Smoke-test the exact installer on a fresh hosted VM, never on a maintainer's machine.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
import { notices } from './notices.mjs'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.DAYBREAK_TEST_HOST, 'github-hosted')
assert.equal(process.env.GITHUB_REPOSITORY, 'QunfengLiao/Daybreak-Public')
assert.equal(process.env.GITHUB_WORKFLOW, 'Release Daybreak')
const win = process.platform === 'win32'
assert(win || process.platform === 'darwin')
const { identifier, version, productName } = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
assert.equal(identifier, 'app.daybreak.notebook')
assert.equal(productName, 'Daybreak')
const data = join(win ? process.env.APPDATA : join(homedir(), 'Library/Application Support'), identifier)
assert(!existsSync(data), 'A notebook already exists. Refusing to start.')
const dbPath = join(data, 'daybreak.sqlite3')

function install() {
  if (win) {
    const installDir = join(process.env.LOCALAPPDATA, productName)
    assert(!existsSync(installDir) && !existsSync(join(process.env.LOCALAPPDATA, identifier)))
    const setup = resolve('artifacts/releases/v' + version, 'Daybreak_' + version + '_x64-setup.exe')
    execFileSync(setup, ['/S', '/NS'], { windowsHide: true, timeout: 90000 })
    return [join(installDir, 'daybreak.exe'), installDir]
  }
  // The workflow passes the read-only mount of the verified DMG.
  const source = join(process.argv[2], 'Daybreak.app')
  const app = join(mkdtempSync(join(process.env.RUNNER_TEMP, 'daybreak-run-')), 'Daybreak.app')
  execFileSync('ditto', [source, app])
  execFileSync('codesign', ['--verify', '--deep', '--strict', app])
  return [join(app, 'Contents/MacOS/daybreak'), join(app, 'Contents/Resources')]
}

const [exe, resources] = install()
assert(existsSync(exe), 'Missing installed executable')
for (const [, name] of notices) assert(existsSync(join(resources, 'licenses', name)), 'Missing ' + name)

// Only open_notebook, invoked by React after startup, creates the first-day entry.
function initialized() {
  if (!existsSync(dbPath)) return false
  const db = new DatabaseSync(dbPath, { readOnly: true, timeout: 1000 })
  try {
    if (!db.prepare('PRAGMA user_version').get().user_version) return false
    return !!db.prepare("SELECT 1 FROM notebook_pages WHERE key='origin' AND json_valid(content)").get()
  } finally {
    db.close()
  }
}

const child = spawn(exe, [], { stdio: 'ignore', windowsHide: true })
await once(child, 'spawn')
try {
  for (let i = 0; i < 120 && !initialized(); i++) {
    assert.equal(child.exitCode, null, 'Packaged app exited on startup')
    await delay(500)
  }
  assert(initialized(), 'Installed WebView did not initialize the notebook')
  await delay(1500)
  assert.equal(child.exitCode, null)
  assert.equal(child.signalCode, null)
  console.log('✓ Installed Daybreak ' + version + ' on ' + process.platform + '/' + process.arch +
    ' · WebView → Tauri → SQLite · bundled notices')
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit')
    child.kill()
    await exited
  }
}
