// Lightweight, offline publication checks. No credentials, GitHub API or network.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, posix } from 'node:path'
import { notices } from './notices.mjs'

const text = path => readFileSync(path, 'utf8').replaceAll('\r', '')
const json = path => JSON.parse(text(path))
const manifest = json('package.json')
const windows = json('src-tauri/tauri.conf.json').app.windows
assert(windows.every(w => !w.additionalBrowserArgs && !w['additional-browser-args']),
  'Browser overrides belong only in disposable test configurations')
assert.equal(manifest.license, 'MPL-2.0')
assert.match(text('LICENSE'), /^Mozilla Public License Version 2\.0\n/)
assert.match(text('LICENSE'), /Exhibit B - "Incompatible With Secondary Licenses" Notice/)
assert.match(text('NOTICE.md'), /SPDX-License-Identifier: MPL-2.0/)
assert(!manifest.scripts['build:site'] && !manifest.scripts['test:site'])
assert.equal(new Set(notices.map(([, name]) => name)).size, notices.length)
for (let [src, name] of notices) {
  assert(!name.includes('/') && !name.includes('\\'), 'Check bundled notice name')
  if (src === 'dist/licenses.md') continue // Created by the Vite build.
  src = src.replace(/^dist\//, 'public/')
  assert(existsSync(src) && text(src).trim(), 'Missing notice ' + src)
}

const files = new Set()
if (existsSync('.git')) {
  const listed = execFileSync('git', ['ls-files', '--cached', '-z'], { encoding: 'utf8' })
  for (const file of listed.split('\0').filter(Boolean)) {
    assert(!/^(?:site|artifacts|test-results|\.tools|node_modules|src-tauri\/target)\//i.test(file), 'Check tracked path: ' + file)
    const sensitive = /(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|id_rsa|id_ed25519)$/i.test(file) ||
      /\.(?:sqlite\d*|db)(?:-.*)?$/i.test(file) ||
      /\.(?:daybreak|bak|dump|dmp|key|pfx|p8|p12|dpapi|pem|jks|keystore|mobileprovision|minisign)$/i.test(file) ||
      /\.key\.(?!pub$).+$/i.test(file)
    const built = /\.(?:exe|dmg|msi|zip|log)$/i.test(file)
    assert(!sensitive && !built, 'Private data or build artifact: ' + file)
    files.add(file)
  }
}
// A downloaded source archive has no .git. Still check references and asset
// integrity there. Never inspect a different repository in an ancestor folder.
const docs = [
  'README.md', 'README.en.md', 'AGENTS.md', 'CONTRIBUTING.md', 'NOTICE.md', 'PRIVACY.md', 'SECURITY.md',
  'CHANGELOG.md', 'controls/README.md', 'scripts/illustrations/README.md', '.github/pull_request_template.md',
  ...readdirSync('docs').filter(s => s.endsWith('.md')).map(s => 'docs/' + s),
]
function checkPath(path) {
  assert(!path.startsWith('../') && !posix.isAbsolute(path) && existsSync(path), 'Missing relative link: ' + path)
  if (files.size) assert(files.has(path) || [...files].some(f => f.startsWith(path.replace(/\/$/, '') + '/')),
    'Link target missing from Git or case differs: ' + path)
}
let count = 0
for (const doc of docs) {
  checkPath(doc)
  const body = text(doc)
  const links = [...body.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)]
  for (const match of links) {
    const url = match[1] || match[2]
    if (/^(https?:|mailto:)/i.test(url)) continue
    const [target, anchor] = decodeURIComponent(url).split('#')
    const path = target ? posix.normalize(posix.join(dirname(doc).replaceAll('\\', '/'), target)) : doc
    checkPath(path)
    if (anchor && path.endsWith('.md')) {
      const ids = [...text(path).matchAll(/^#{1,6} (.+)$/gm)]
        .map(hit => hit[1].toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-'))
      assert(ids.includes(anchor), 'Missing heading: ' + url + ' in ' + doc)
    }
    count++
  }
}

const pictures = doc => [...text(doc).matchAll(/<img .*?src="([^"]+)".*?alt="([^"]+)"/g)].map(m => m[1])
const images = pictures('README.md')
assert.deepEqual(images, pictures('README.en.md'), 'Both README files should show the same examples')
const gallery = readdirSync('docs/images').map(f => 'docs/images/' + f)
assert.equal(gallery.length, 14)
for (const path of gallery) {
  assert(images.includes(path), 'Review the unreferenced image ' + path)
  const bytes = readFileSync(path)
  assert(bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.length > 1000, 'Invalid demo image: ' + path)
}
const photos = json('src/features/postcards/photography.json')
assert.equal(new Set(photos.map(p => p.id)).size, photos.length)
for (const p of photos) {
  const url = new URL(p.source)
  assert.equal(url.origin, 'https://www.flickr.com')
  assert.equal('f' + url.pathname.split('/').filter(Boolean).at(-1), p.id)
  assert(p.author.trim() && /^[0-9a-f]{64}$/.test(p.sha256), 'Check attribution for ' + p.id)
}
for (const item of json('src/features/postcards/editions.json')) checkPath('public/postcards/' + item.id + '.webp')
console.log('Checked', docs.length, 'documents,', count, 'local links,', gallery.length, 'examples,', photos.length, 'photo credits.')
console.log(files.size ? 'Checked tracked paths: ' + files.size : 'Source archive: tracked path check skipped.')
