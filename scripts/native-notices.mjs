// Regenerate only after reviewing changes to Cargo.lock. Reads cached crates
// for all shipping targets. The normal build uses the checked-in result.
import './toolchain.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const targets = ['x86_64-pc-windows-gnu', 'x86_64-pc-windows-msvc', 'aarch64-apple-darwin', 'x86_64-apple-darwin']
const notices = new Map()
const packages = new Map()
const sources = new Map([
  ['https://github.com/dropbox/rust-alloc-no-stdlib', ['alloc-stdlib', 'LICENSE']],
  ['https://github.com/wravery/webview2-rs', ['webview2-rs', 'LICENSE']],
  ['https://github.com/madsmtm/objc2', ['objc2', 'LICENSE.md']],
])
const read = file => readFileSync(file, 'utf8').replaceAll('\r', '').replace(/[ \t]+$/gm, '').trim()
const cargo = (...args) => execFileSync('cargo', [...args, '--locked', '--offline'], {
  cwd: 'src-tauri', encoding: 'utf8', maxBuffer: 48 * 1024 * 1024,
})
function notice(file) {
  const text = read(file)
  assert(text && !text.includes('\u0000') && !text.includes('\uFFFD'), 'Check the text encoding of ' + file)
  if (!notices.has(text)) notices.set(text, notices.size + 1)
  return '[' + notices.get(text) + ']'
}
function describe(crate) {
  const folder = dirname(crate.manifest_path)
  const labels = readdirSync(folder, { withFileTypes: true })
    .filter(f => f.isFile() && /^(?:licen[cs]es?|copying|notice|unlicense|copyright|authors|patents)(?:[._-]|$)/i.test(f.name))
    .map(f => f.name).sort().map(name => name + ' ' + notice(join(folder, name)))
  // Some workspaces publish crates without their repository-level notices.
  // Keep reviewed, verbatim copies and identify the exact upstream revision.
  if (!labels.length) {
    const source = sources.get(crate.repository)
    assert(source, 'No license text for ' + crate.name + '. Review its upstream workspace.')
    const [copy, filename] = source
    const revision = JSON.parse(read(join(folder, '.cargo_vcs_info.json'))).git.sha1
    assert(/^[a-f0-9]{40}$/.test(revision))
    labels.push(crate.repository + '/blob/' + revision + '/' + filename + ' ' +
      notice('scripts/notices/' + copy + '.txt'))
  }
  return labels.join(', ')
}

for (const target of targets) {
  const tree = cargo('tree', '--target', target, '--edges', 'normal,no-proc-macro', '--prefix', 'none', '--format', '{p}')
  const wanted = new Set(tree.trim().split(/\r?\n/).slice(1).map(s => s.replace(/ \(\*\)$/, '')))
  const data = JSON.parse(cargo('metadata', '--format-version', '1', '--filter-platform', target))
  for (const crate of data.packages) {
    const id = crate.name + ' v' + crate.version
    if (wanted.delete(id)) packages.set(id, crate)
  }
  assert(!wanted.size, 'Unmatched runtime packages: ' + [...wanted].join(', '))
}

const lines = [
  'Daybreak | Native runtime dependencies',
  'Targets: ' + targets.join(', '),
  'Version, upstream license expression, source, and references to the texts below.',
  'Generated with node scripts/native-notices.mjs from src-tauri/Cargo.lock.',
  '',
]
for (const id of [...packages.keys()].sort()) {
  const pkg = packages.get(id)
  assert(pkg.license, 'Missing license expression for ' + id)
  lines.push(id + ' | ' + pkg.license,
    'https://crates.io/crates/' + pkg.name + '/' + pkg.version, describe(pkg), '')
}
for (const [text, i] of notices) lines.push('===== [' + i + '] =====', '', text, '')
const file = 'public/LICENSE-native.txt'
const content = lines.join('\n')
if (process.argv.includes('--check')) {
  assert.equal(read(file) === content.trim(), true, 'Rebuild native notices and review the changes')
} else {
  writeFileSync(file, content)
}
console.log(packages.size + ' runtime packages, ' + notices.size + ' distinct texts, ' + targets.length + ' targets')
