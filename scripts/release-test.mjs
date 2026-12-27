// Use the real Tauri signer on test data. No network, distribution keys or platform installers.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { assemble, targets, verifyPublished } from './release.mjs'

const native = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
const tag = 'v' + native.version
const repo = 'QunfengLiao/Daybreak-Public'
const cli = resolve('scripts/release.mjs')

function temporary(t) {
  const parent = realpathSync(tmpdir())
  const folder = mkdtempSync(join(parent, 'daybreak-release-'))
  t.after(() => {
    assert.equal(realpathSync(folder), folder)
    assert.equal(dirname(folder), parent)
    assert(basename(folder).startsWith('daybreak-release-'))
    rmSync(folder, { recursive: true, maxRetries: 3 })
  })
  return folder
}

test('release validation rejects mismatched tags, wrong repositories and non-increasing versions', t => {
  const cwd = temporary(t)
  mkdirSync(join(cwd, 'src-tauri'))
  mkdirSync(join(cwd, 'docs'))
  for (const file of ['src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml', 'src-tauri/Cargo.lock', 'package.json', 'docs/release-notes.md']) {
    copyFileSync(file, join(cwd, file))
  }
  const run = (args, override) => spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: 'utf8', windowsHide: true,
    env: { ...process.env, GITHUB_REPOSITORY: repo, GITHUB_REF_TYPE: 'branch', PUBLISHED_TAGS: '', ...override },
  })
  assert.equal(run(['validate'], { GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: tag }).stdout.trim(), tag)
  assert.notEqual(run(['validate'], { GITHUB_REF_TYPE: 'tag', GITHUB_REF_NAME: 'v0.0.0' }).status, 0)
  assert.notEqual(run(['validate'], { GITHUB_REPOSITORY: 'example/Daybreak' }).status, 0)
  assert.notEqual(run(['validate'], { PUBLISHED_TAGS: 'v0.0.0\n' + tag }).status, 0)
  assert.notEqual(run(['bump', '0.0.0']).status, 0)
  assert.notEqual(run(['bump', '1.0.0-rc.1']).status, 0)
  const next = native.version.replace(/\d+$/, n => String(Number(n) + 1))
  assert.equal(run(['bump', next]).status, 0)
  assert.equal(run(['validate'], { PUBLISHED_TAGS: tag }).stdout.trim(), 'v' + next)
  writeFileSync(join(cwd, 'package.json'), '{"version":"0.0.0"}')
  assert.notEqual(run(['validate']).status, 0)
})

test('only Apple silicon and Windows x64 are release targets', () => {
  assert.deepEqual(Object.keys(targets).sort(), ['darwin-aarch64', 'windows-x86_64'])
  assert.deepEqual(targets['darwin-aarch64'], {
    asset: 'Daybreak_' + native.version + '_aarch64.app.tar.gz', triple: 'aarch64-apple-darwin',
  })
})

function signedFixture(t) {
  const work = temporary(t)
  const root = join(work, 'assets')
  const key = join(work, 'fixture.key')
  mkdirSync(root)
  const env = { ...process.env, TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '' }
  delete env.TAURI_SIGNING_PRIVATE_KEY
  delete env.TAURI_SIGNING_PRIVATE_KEY_PATH
  const sign = (...args) => execFileSync(process.execPath,
    [resolve('node_modules/@tauri-apps/cli/tauri.js'), 'signer', ...args], {
      env, stdio: 'ignore', windowsHide: true,
    })
  sign('generate', '--ci', '-w', key)
  const pubkey = readFileSync(key + '.pub', 'utf8').trim()
  assert.notEqual(pubkey, native.plugins.updater.pubkey)
  const path = platform => join(root, targets[platform].asset)
  for (const platform of Object.keys(targets)) {
    const file = path(platform)
    writeFileSync(file, platform)
    sign('sign', '-f', key, '--app-version', native.version, file)
    if (platform.startsWith('darwin-')) writeFileSync(file.replace('.app.tar.gz', '.dmg'), platform)
  }
  const manifest = () => assemble(root, repo, '测试更新', pubkey)
  return { root, path, sign, key, pubkey, manifest }
}

test('the manifest excludes Intel Macs and unverified or incomplete packages', t => {
  const { root, path, sign, key, pubkey, manifest } = signedFixture(t)
  const output = manifest()
  assert.equal(output.version, native.version)
  assert.deepEqual(Object.keys(output.platforms).sort(), ['darwin-aarch64', 'windows-x86_64'])
  assert(output.platforms['darwin-aarch64'].url.endsWith('_aarch64.app.tar.gz'))
  for (const [platform, asset] of Object.entries(output.platforms)) {
    const file = path(platform)
    assert.equal(asset.url, 'https://github.com/' + repo + '/releases/download/' + tag + '/' + basename(file))
    assert.equal(asset.signature, readFileSync(file + '.sig', 'utf8').trim())
  }
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'latest.json'))), output)
  const hashes = readFileSync(join(root, 'SHA256SUMS'), 'utf8').trim().split('\n')
  assert.equal(hashes.length, 6)
  for (const line of hashes) {
    const [digest, file] = line.split('  ')
    assert.equal(digest, createHash('sha256').update(readFileSync(join(root, file))).digest('hex'))
  }
  assert.throws(() => assemble(root, repo, '测试更新'), /Wrong Daybreak signer/)
  const extra = join(root, 'Daybreak_' + native.version + '_universal.dmg')
  writeFileSync(extra, 'previous universal installer')
  assert.throws(manifest, /Unexpected or missing/)
  unlinkSync(extra)
  const file = path('darwin-aarch64')
  writeFileSync(file, 'wrong file')
  assert.throws(manifest, /signature is invalid/)
  writeFileSync(file, 'darwin-aarch64')
  sign('sign', '-f', key, '--app-version', '0.0.0', file)
  assert.throws(manifest, /different version/)
  unlinkSync(path('windows-x86_64') + '.sig')
  assert.throws(manifest, /ENOENT/)
})

test('anonymous verification checks the latest feed first, then every published file without modifying it', async t => {
  const { root, pubkey, manifest } = signedFixture(t)
  manifest()
  const feed = 'https://github.com/' + repo + '/releases/latest/download/latest.json'
  const release = 'https://github.com/' + repo + '/releases/download/' + tag + '/'
  const files = readdirSync(root).sort()
  const original = files.map(file => readFileSync(join(root, file)))
  const seen = []
  const request = async (url, options) => {
    assert.equal(options.credentials, 'omit')
    assert.equal(options.headers, undefined)
    if (!seen.length) assert.equal(url, feed)
    else assert(url.startsWith(release))
    seen.push(basename(url))
    return new Response(readFileSync(join(root, basename(url))))
  }
  const urls = await verifyPublished(root, repo, pubkey, request)
  assert.deepEqual(seen.sort(), files)
  assert.equal(urls.filter(url => /\.(exe|dmg)$/.test(url)).length, 2)
  assert.deepEqual(files.map(file => readFileSync(join(root, file))), original)
})

test('a stale endpoint stops downloads, and truncated or missing published files fail verification', async t => {
  const { root, pubkey, manifest } = signedFixture(t)
  manifest()
  const probe = request => verifyPublished(root, repo, pubkey, request)
  let calls = 0
  await assert.rejects(probe(async () => { calls++; return new Response('old feed') }), /latest.json/)
  assert.equal(calls, 1)
  await assert.rejects(probe(async url => {
    if (url.endsWith('.dmg')) return new Response(null, { status: 404 })
    if (url.endsWith('.exe')) return new Response('wrong bytes')
    return new Response(readFileSync(join(root, basename(url))))
  }), /_aarch64.dmg · HTTP 404[\s\S]*setup.exe · Download differs/)
  writeFileSync(join(root, 'SHA256SUMS'), 'replaced')
  await assert.rejects(probe(async () => { throw Error('network should not be reached') }), /Local checksums/)
})
