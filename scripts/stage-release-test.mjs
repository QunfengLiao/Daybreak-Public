import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { repository } from './ci.mjs'
import { targets } from './release.mjs'
import { collect, dispatch, jobTiming, stageCommands } from './stage-release.mjs'

const sha = 'c'.repeat(40)
const tag = 'v' + JSON.parse(readFileSync('src-tauri/tauri.conf.json')).version
const ids = ['123', '456']
const platforms = ['windows-x86_64', 'darwin-aarch64']
const [exe, tar] = platforms.map(key => targets[key].asset)
const dmg = tar.replace('.app.tar.gz', '.dmg')
const digest = name => createHash('sha256').update(name).digest('hex')

function temp(t) {
  const parent = realpathSync(tmpdir())
  const folder = mkdtempSync(join(parent, 'daybreak-collect-'))
  t.after(() => {
    assert.equal(dirname(realpathSync(folder)), parent)
    assert(basename(folder).startsWith('daybreak-collect-'))
    rmSync(folder, { recursive: true, maxRetries: 3 })
  })
  return folder
}

// Fake GitHub CLI with separate job logs and downloaded bytes. No credentials or network.
function fixture({ run = {}, job = {}, logs = log => log, download = () => {} } = {}) {
  const repo = { full_name: repository, private: false }
  return async (...args) => {
    if (args[0] === 'run') {
      const [,, id,, owner,, name,, folder] = args
      const i = ids.indexOf(id)
      assert.equal(owner, repository)
      assert.equal(name, 'release-' + platforms[i])
      mkdirSync(folder)
      for (const file of i ? [tar, dmg] : [exe]) writeFileSync(join(folder, file), file)
      download(folder, i)
      return ''
    }
    assert.equal(args[0], 'api')
    const path = args[1]
    assert(path.startsWith('repos/' + repository + '/actions/'))
    const number = Number(path.match(/\/(\d+)(?:\/|$)/)[1])
    if (path.endsWith('/logs')) {
      const files = number === 124 ? [exe] : [tar, dmg]
      return logs(files.map(f => '2026-12-27T10:38:24.8839882Z ' + digest(f) +
        (f === exe ? ' *./' : '  ./') + f).join('\r\n'))
    }
    if (path.endsWith('/jobs?filter=latest')) {
      const platform = platforms[ids.indexOf(String(number))]
      return JSON.stringify({ jobs: [{
        id: number + 1, name: 'build (' + platform + ')', run_id: number, head_sha: sha, conclusion: 'success',
        steps: [
          { name: 'Package for local signing', conclusion: 'success' },
          { name: 'Package and verify the signed update', conclusion: 'skipped' },
          { name: 'Record package digests for the maintainer', conclusion: 'success' },
        ], ...job,
      }] })
    }
    return JSON.stringify({ id: number, repository: repo, head_repository: repo, path: '.github/workflows/release.yml',
      head_sha: sha, event: 'workflow_dispatch', head_branch: 'main', status: 'completed', conclusion: 'success', ...run })
  }
}

test('dispatches separate unsigned builds with a pinned source and can retry one alone', () => {
  const both = stageCommands(sha)
  assert.deepEqual(both.map(c => c.platform), platforms)
  for (const item of both) {
    assert.deepEqual(stageCommands(sha, item.platform), [item])
    assert.deepEqual(item.args, ['workflow', 'run', 'release.yml', '--repo', repository, '--ref', 'main',
      '-f', 'publish=false', '-f', 'platform=' + item.platform, '-f', 'expected_sha=' + sha])
  }
  assert.throws(() => stageCommands(sha, 'darwin-x86_64'))
})

test('branch drift and an existing tag stop both requests before runner allocation', async () => {
  for (const stale of ['branch', 'tag']) {
    const requests = []
    const call = async (kind, path) => {
      requests.push(kind)
      if (path.includes('/heads/')) return stale === 'branch' ? '0'.repeat(40) : sha
      return JSON.stringify(stale === 'tag' ? [{ ref: 'refs/tags/' + tag }] : [])
    }
    await assert.rejects(dispatch(sha, tag, stageCommands(sha), call, () => {}), /differ|already exists/)
    assert.deepEqual(requests, ['api', 'api'])
  }
})

test('both tasks start independently and a failed request never re-dispatches either side', async () => {
  const started = [], reported = []
  const call = async (kind, path, ...args) => {
    if (kind === 'api') return path.includes('/heads/') ? sha : '[]'
    started.push(args.find(arg => arg.startsWith('platform=')))
    await Promise.resolve()
    assert.equal(started.length, 2)
    if (args.includes('platform=windows-x86_64')) throw Error('timeout')
    return 'mac-run'
  }
  await assert.rejects(dispatch(sha, tag, stageCommands(sha), call, (...a) => reported.push(a)), /windows-x86_64/)
  assert.deepEqual(started, platforms.map(p => 'platform=' + p))
  assert.deepEqual(reported, [['darwin-aarch64', 'mac-run']])
})

test('only three verified files reach the release directory and a second collection cannot overwrite it', async t => {
  const parent = temp(t)
  const { hashes } = await collect(parent, tag, sha, ids, fixture())
  assert.deepEqual(readdirSync(parent), [tag])
  assert.deepEqual(readdirSync(join(parent, tag)).sort(), [exe, tar, dmg].sort())
  assert.deepEqual(hashes, { [exe]: digest(exe), [tar]: digest(tar), [dmg]: digest(dmg) })
  await assert.rejects(collect(parent, tag, sha, ids, fixture()), /Refusing to replace/)
  assert.equal(readFileSync(join(parent, tag, exe), 'utf8'), exe)
})

test('rejects mixed commits, other workflows, stale jobs, untrusted sources and invalid IDs', async t => {
  const parent = temp(t)
  for (const run of [{ head_sha: 'wrong' }, { path: 'fake.yml' }, { event: 'push' }, { head_branch: 'test' },
    { status: 'in_progress' }, { conclusion: 'failure' }, { head_repository: {} }, { repository: {} }]) {
    await assert.rejects(collect(parent, tag, sha, ids, fixture({ run })), /Unexpected source/)
  }
  for (const job of [{ steps: [] }, { head_sha: 'wrong' }, { run_id: 987 }, { conclusion: 'failure' }]) {
    await assert.rejects(collect(parent, tag, sha, ids, fixture({ job })), /signing|successful job/)
  }
  await assert.rejects(collect(parent, tag, sha, [...ids].reverse(), fixture()), /successful job/)
  await assert.rejects(collect(parent, tag, sha, ['123', '../abc'], fixture()), /run IDs/)
  assert.deepEqual(readdirSync(parent), [])
})

test('timings distinguish waiting, compilation and validation, ignoring copied rerun timestamps', () => {
  const time = seconds => new Date(seconds * 1000).toISOString()
  const job = { created_at: time(1), started_at: time(65), completed_at: time(485), steps: [
    { name: 'Build without signing credentials', started_at: time(70), completed_at: time(131), conclusion: 'success' },
    { name: 'Verify Windows update and restart', started_at: time(160), completed_at: time(180), conclusion: 'success' },
    { name: 'Install and start the packaged Windows application', started_at: time(200), completed_at: time(210), conclusion: 'success' },
    { name: 'Check staged build when main has no matching result', conclusion: 'skipped' },
  ] }
  assert.equal(jobTiming(job), '启动等待 1m04s · 编译 1m01s · 安装与升级验证 0m30s · 任务执行 7m00s')
  assert(!jobTiming({ ...job, created_at: time(490) }).includes('启动等待'))
})

test('bad logs, tampering and download errors never leave a partial release', async t => {
  const parent = temp(t)
  const cases = [
    { logs: () => '' }, { logs: log => log + '\n' + log },
    { download: (dir, i) => { if (i) writeFileSync(join(dir, tar), 'changed') } },
    { download: (dir, i) => { if (!i) writeFileSync(join(dir, exe), '') } },
    { download: dir => writeFileSync(join(dir, 'unexpected.sig'), 'signature') },
    { download: () => { throw Error('artifact expired') } },
  ]
  for (const options of cases) {
    await assert.rejects(collect(parent, tag, sha, ids, fixture(options)), /digests|Changed file|Empty file|contents|expired/)
    assert.deepEqual(readdirSync(parent), [])
  }
})
