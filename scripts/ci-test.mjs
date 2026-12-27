import assert from 'node:assert/strict'
import { test } from 'node:test'
import { desktopRequired, releaseMatrix, repository, runners, verified } from './ci.mjs'
import { targets } from './release.mjs'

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

test('staging may select one desktop, but a signed release always requires both', () => {
  assert.deepEqual(Object.keys(runners), Object.keys(targets))
  const windows = { os: 'windows-latest', platform: 'windows-x86_64' }
  const mac = { os: 'macos-latest', platform: 'darwin-aarch64' }
  assert.deepEqual(releaseMatrix('both', '', sha, true).include, [windows, mac])
  for (const pair of [windows, mac]) {
    assert.deepEqual(releaseMatrix(pair.platform, sha, sha, false).include, [pair])
    assert.throws(() => releaseMatrix(pair.platform, sha, sha, true), /both platforms/)
  }
  assert.throws(() => releaseMatrix('both', 'b'.repeat(40), sha, false), /branch moved/)
  assert.throws(() => releaseMatrix('darwin-universal', '', sha, false), /Unsupported/)
})

test('reuse only a completed matching check step on a trusted push for this platform and SHA', async () => {
  const source = { full_name: repository }
  const run = { event: 'push', path: '.github/workflows/check.yml', repository: source, head_repository: source,
    id: 37, run_attempt: 2, head_sha: sha, head_branch: 'main', status: 'in_progress', conclusion: null }
  const job = { name: 'verify (windows-latest)', head_sha: sha, run_id: run.id, status: 'in_progress',
    conclusion: null, steps: [{ name: 'Typecheck and test', conclusion: 'success' }] }
  function check(runPatch, jobPatch) {
    return verified(sha, 'windows-x86_64', async path => {
      if (path === 'workflows/check.yml/runs?event=push&branch=main&head_sha=' + sha) {
        return { workflow_runs: [{ ...run, ...runPatch }] }
      }
      assert.equal(path, 'runs/37/attempts/2/jobs')
      return { jobs: [{ ...job, ...jobPatch }] }
    })
  }
  assert(await check()) // Windows UI checks may still be running.
  const success = { status: 'completed', conclusion: 'success' }
  assert(await check(success, success))
  for (const patch of [{ event: 'pull_request' }, { head_branch: 'test' }, { path: 'other.yml' },
    { repository: {} }, { head_repository: {} }, { head_sha: 'stale' }, { conclusion: 'failure' }]) {
    assert.equal(await check(patch), false)
  }
  for (const patch of [{ run_id: 12 }, { head_sha: 'stale' }, { name: 'verify (macos-latest)' },
    { conclusion: 'cancelled' }, { steps: [] }, { steps: [{ name: 'Typecheck and test', conclusion: 'skipped' }] }]) {
    assert.equal(await check({}, patch), false)
  }
  assert.equal(await verified(sha, 'windows-x86_64', () => { throw Error('offline') }), false)
})
