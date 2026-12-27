// Keep version checks, file naming and manifest assembly identical on all runners.
import './toolchain.mjs'
import { notices } from './notices.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, createPublicKey, verify } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const text = file => readFileSync(file, 'utf8').trim()
const native = JSON.parse(text('src-tauri/tauri.conf.json'))
const { version, identifier, plugins: { updater } } = native
const tag = 'v' + version
const root = resolve('artifacts/releases', tag)
export const targets = {
  'windows-x86_64': { asset: 'Daybreak_' + version + '_x64-setup.exe', triple: '' },
  'darwin-aarch64': { asset: 'Daybreak_' + version + '_aarch64.app.tar.gz', triple: 'aarch64-apple-darwin' },
}

const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

function newer(next, previous) {
  const current = previous.split('.').map(Number)
  const diff = next.split('.').map((value, i) => Number(value) - current[i])
  return diff.find(value => value !== 0) > 0
}

function validate() {
  assert.match(version, stable)
  assert(version.split('.').every(value => Number(value) < 65536), 'Windows version component too large')
  assert.equal(identifier, 'app.daybreak.notebook')
  assert.equal(JSON.parse(text('package.json')).version, version)
  assert.equal(text('src-tauri/Cargo.toml').match(/^version = "([^"]+)"/m)?.[1], version)
  assert.equal(text('src-tauri/Cargo.lock').match(/name = "daybreak"\r?\nversion = "([^"]+)"/)?.[1], version)
  assert.equal(updater.requireSignedVersion, true)
  assert.equal(updater.endpoints.length, 1)
  assert(!updater.dangerousInsecureTransportProtocol && !updater.allowDowngrades)
  const repo = updater.endpoints[0].match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases\/latest\/download\/latest\.json$/)?.[1]
  assert(repo, 'Expected a GitHub Releases endpoint')
  if (process.env.GITHUB_REPOSITORY) {
    assert.equal(repo.toLowerCase(), process.env.GITHUB_REPOSITORY.toLowerCase(), 'Check the embedded update repository')
  }
  if (process.env.GITHUB_REF_TYPE === 'tag') {
    assert.equal(process.env.GITHUB_REF_NAME, tag, 'Tag and app version differ')
  }
  for (const name of (process.env.PUBLISHED_TAGS || '').split(/\s+/)) {
    const previous = name.replace(/^v/, '')
    if (stable.test(previous)) assert(newer(version, previous), 'Already published ' + name + ' or newer')
  }
  assert(text('docs/release-notes.md').length > 0, 'Write release notes before publishing')
  return repo
}

function bump(next) {
  assert.match(next, stable)
  assert(next.split('.').every(value => Number(value) < 65536) && newer(next, version), 'Choose a higher stable version')
  const edits = [
    ['package.json', /("version": ")[^"]+"/],
    ['src-tauri/tauri.conf.json', /("version": ")[^"]+"/],
    ['src-tauri/Cargo.toml', /^(version = ")[^"]+"/m],
    ['src-tauri/Cargo.lock', /(name = "daybreak"\r?\nversion = ")[^"]+"/],
  ].map(([file, pattern]) => {
    const original = readFileSync(file, 'utf8')
    const updated = original.replace(pattern, (_, prefix) => prefix + next + '"')
    assert.notEqual(updated, original, 'Cannot update ' + file)
    return [file, updated]
  })
  for (const [file, updated] of edits) writeFileSync(file, updated)
  console.log('Daybreak v' + next + ' · 请同步更新 docs/release-notes.md')
}

// Tauri 2 signs the installer using a prehashed minisign signature. Verify the
// artifact AND the authenticated version before making a release visible.
export function verifyArtifact(bytes, signature, publicKey, expected) {
  const decode = value => Buffer.from(value, 'base64')
  const key = decode(decode(publicKey).toString().split(/\r?\n/)[1])
  const [, line, comment, global] = decode(signature).toString().split(/\r?\n/)
  const signed = decode(line)
  assert.equal(key.length, 42)
  assert.equal(signed.length, 74)
  assert.equal(signed.toString('ascii', 0, 2), 'ED')
  assert(key.subarray(2, 10).equals(signed.subarray(2, 10)), 'Wrong Daybreak signer')
  const publicEd = createPublicKey({
    key: { kty: 'OKP', crv: 'Ed25519', x: key.subarray(10).toString('base64url') }, format: 'jwk',
  })
  const sig = signed.subarray(10)
  const digest = createHash('blake2b512').update(bytes).digest()
  assert(verify(null, digest, publicEd, sig), 'Package signature is invalid')
  assert(comment.startsWith('trusted comment: '))
  const trusted = comment.slice('trusted comment: '.length)
  assert(verify(null, Buffer.concat([sig, Buffer.from(trusted)]), publicEd, decode(global)), 'Signature metadata is invalid')
  assert.deepEqual(trusted.split('\t').filter(field => field.startsWith('version:')), ['version:' + expected],
    'Package signed for a different version')
}

function desktop(command, target) {
  assert(Object.hasOwn(targets, target), 'Unsupported desktop target')
  const { asset, triple } = targets[target]
  const mac = target.startsWith('darwin-')
  assert.equal(process.platform, mac ? 'darwin' : 'win32')
  if (!mac) assert.equal(process.arch, 'x64')
  const cli = resolve('node_modules/@tauri-apps/cli/tauri.js')
  const staging = command === 'stage'
  const args = [cli, staging ? 'bundle' : command, '--ci']
  if (triple) args.push('--target', triple)
  if (command === 'build') {
    execFileSync(process.execPath, [...args, '--no-bundle', '--', '--locked'], { stdio: 'inherit' })
    return
  }
  if (staging) {
    assert(!process.env.TAURI_SIGNING_PRIVATE_KEY && !process.env.TAURI_SIGNING_PRIVATE_KEY_PATH &&
      !process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD, 'Do not stage with signing credentials')
  } else {
    assert(process.env.TAURI_SIGNING_PRIVATE_KEY, 'Missing TAURI_SIGNING_PRIVATE_KEY')
    assert(process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD, 'Missing TAURI_SIGNING_PRIVATE_KEY_PASSWORD')
  }
  const resources = Object.fromEntries(notices.map(([file, name]) => ['../' + file, 'licenses/' + name]))
  const config = { bundle: {
    createUpdaterArtifacts: !staging, resources,
    ...(mac ? { macOS: { signingIdentity: '-' } } : { windows: { allowDowngrades: false } }),
  } }
  args.push('--bundles', mac ? 'app,dmg' : 'nsis', '--config', JSON.stringify(config))
  execFileSync(process.execPath, args, { stdio: 'inherit' })
  const build = resolve(process.env.CARGO_TARGET_DIR || 'src-tauri/target', triple, 'release/bundle')
  const path = mac ? join(build, 'macos/Daybreak.app.tar.gz') : join(build, 'nsis', asset)
  // Keep the ad-hoc macOS application signature and executable permissions.
  // The updater signature is attached only on the maintainer's machine.
  if (staging && mac) {
    execFileSync('tar', ['-czf', path, '-C', join(build, 'macos'), 'Daybreak.app'], {
      stdio: 'inherit', env: { ...process.env, COPYFILE_DISABLE: '1' },
    })
  }
  if (!staging) verifyArtifact(readFileSync(path), text(path + '.sig'), updater.pubkey, version)
  mkdirSync(root, { recursive: true })
  copyFileSync(path, join(root, asset))
  if (!staging) copyFileSync(path + '.sig', join(root, asset + '.sig'))
  if (mac) {
    const dmg = asset.replace('.app.tar.gz', '.dmg')
    copyFileSync(join(build, 'dmg', dmg), join(root, dmg))
  }
  console.log((staging ? 'Staged ' : 'Verified ') + target + ' → ' + root)
}

function verifiedPackages(dir, repository, publicKey) {
  const files = []
  const platforms = {}
  for (const [platform, { asset }] of Object.entries(targets)) {
    const path = join(dir, asset)
    const signature = text(path + '.sig')
    const bytes = readFileSync(path)
    assert(bytes.length > 0 && bytes.length <= 192 * 1024 * 1024, 'Unsupported update size')
    verifyArtifact(bytes, signature, publicKey, version)
    platforms[platform] = { signature, url: 'https://github.com/' + repository + '/releases/download/' + tag + '/' + asset }
    files.push(asset, asset + '.sig')
    if (platform.startsWith('darwin-')) {
      const dmg = asset.replace('.app.tar.gz', '.dmg')
      assert(statSync(join(dir, dmg)).size, 'Empty macOS disk image')
      files.push(dmg)
    }
  }
  assert.deepEqual(readdirSync(dir).filter(n => !['latest.json', 'SHA256SUMS'].includes(n)).sort(), files.sort(),
    'Unexpected or missing release assets')
  return { files, platforms }
}

function checksums(dir, files) {
  return new Map([...files, 'latest.json'].sort().map(file =>
    [file, createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')]))
}

function formatHashes(hashes) {
  return [...hashes].map(([file, hash]) => hash + '  ' + file).join('\n') + '\n'
}

export function assemble(dir, repository, notes, publicKey = updater.pubkey) {
  const { files, platforms } = verifiedPackages(dir, repository, publicKey)
  const manifest = { version, notes, pub_date: new Date().toISOString(), platforms }
  assert(Buffer.byteLength(JSON.stringify(manifest, null, 2)) < 128 * 1024)
  writeFileSync(join(dir, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n')
  writeFileSync(join(dir, 'SHA256SUMS'), formatHashes(checksums(dir, files)))
  return manifest
}

// Recheck local signatures, then compare anonymous downloads against those exact
// bytes. Probe the app's latest URL first so a stale feed costs no binary downloads.
export async function verifyPublished(dir, repository, publicKey = updater.pubkey, request = fetch) {
  const { files, platforms } = verifiedPackages(dir, repository, publicKey)
  const manifest = JSON.parse(text(join(dir, 'latest.json')))
  assert.equal(manifest.version, version)
  assert.deepEqual(manifest.platforms, platforms, 'Unexpected local platform, URL or signature')
  const expected = checksums(dir, files)
  const sums = formatHashes(expected)
  assert.equal(readFileSync(join(dir, 'SHA256SUMS'), 'utf8'), sums, 'Local checksums do not match')
  expected.set('SHA256SUMS', createHash('sha256').update(sums).digest('hex'))
  const base = 'https://github.com/' + repository + '/releases/'
  async function check(name) {
    const url = base + (name === 'latest.json' ? 'latest/download/' : 'download/' + tag + '/') + name
    const response = await request(url, { credentials: 'omit', signal: AbortSignal.timeout(180000) })
    if (response.status !== 200) {
      await response.body?.cancel()
      throw Error('HTTP ' + response.status)
    }
    const size = statSync(join(dir, name)).size
    const hash = createHash('sha256')
    let bytes = 0
    for await (const chunk of response.body) {
      bytes += chunk.length
      assert(bytes <= size, 'Oversized download')
      hash.update(chunk)
    }
    assert(bytes === size && hash.digest('hex') === expected.get(name), 'Download differs from signed release')
    return url
  }
  async function verifyGroup(names) {
    const results = await Promise.allSettled(names.map(check))
    const failures = results.flatMap((r, i) => r.status === 'rejected' ? [names[i] + ' · ' + r.reason.message] : [])
    if (failures.length) throw Error('Check the published release before retrying verification.\n' + failures.join('\n'))
    return results.map(r => r.value)
  }
  await verifyGroup(['latest.json'])
  return verifyGroup([...files, 'SHA256SUMS'])
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repository = validate()
  const [command, target] = process.argv.slice(2)
  if (command === 'validate') console.log(tag)
  else if (command === 'bump') bump(target)
  else if (['build', 'bundle', 'stage'].includes(command)) desktop(command, target)
  else if (command === 'manifest') assemble(root, repository, text('docs/release-notes.md'))
  else if (command === 'verify') {
    const urls = await verifyPublished(root, repository)
    console.log(tag + ' · 已匿名核对更新清单、安装包、更新包、签名和 SHA-256。')
    for (const url of urls) if (/\.(exe|dmg)$/.test(url)) console.log(url)
  } else throw Error('Expected validate, bump, build, stage, bundle, manifest or verify')
}
