import assert from 'node:assert/strict'
import { test } from 'node:test'
import { desktopRequired } from './ci.mjs'

const sha = 'a'.repeat(40)

test('only known documentation and screenshots may skip desktop checks', () => {
  const docs = ['README.md', 'README.en.md', 'docs/images/paper-coast.webp', 'docs/updates.md']
  assert.equal(desktopRequired(sha, () => docs), false)
  for (const file of ['docs/assets.md', 'NOTICE.md', 'docs/release-notes.md', 'docs/images/app.ts',
    'docs/unknown.md', 'src-tauri/Cargo.lock', 'src/App.tsx', 'scripts/release.mjs',
    '.github/workflows/release.yml', 'pnpm-lock.yaml', 'README.md\nindex.ts']) {
    assert.equal(desktopRequired(sha, () => [...docs, file]), true, file)
  }
})

test('new branches, manual checks, incomplete history and empty differences run both platforms', () => {
  for (const ref of [undefined, '', '0'.repeat(40), '--name-only', sha.slice(1)]) {
    assert.equal(desktopRequired(ref, () => ['README.md']), true)
  }
  assert.equal(desktopRequired(sha, () => { throw Error('missing commit') }), true)
  assert.equal(desktopRequired(sha, () => []), true)
})
