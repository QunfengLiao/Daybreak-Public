// Maintainer-side orchestration only. No key access, tag creation or publishing.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { releaseMatrix, repository } from './ci.mjs'
import { targets } from './release.mjs'

const github = promisify(execFile)
const win = 'windows-x86_64'
const mac = 'darwin-aarch64'
const exe = targets[win].asset
const update = targets[mac].asset
const dmg = update.replace('.app.tar.gz', '.dmg')
const base = 'repos/' + repository

async function gh(...args) {
  const { stdout } = await github('gh', args, {
    windowsHide: true, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    timeout: args[0] === 'run' ? 240000 : 60000,
    env: { ...process.env, GH_HOST: 'github.com', GH_PROMPT_DISABLED: '1' },
  })
  return stdout.trim()
}

export function stageCommands(sha, selection = 'both') {
  return releaseMatrix(selection, sha, sha, false).include.map(({ platform }) => ({
    platform,
    args: ['workflow', 'run', 'release.yml', '--repo', repository, '--ref', 'main',
      '-f', 'publish=false', '-f', 'platform=' + platform, '-f', 'expected_sha=' + sha],
  }))
}

// Await the other platform even on failure. Never repeat a dispatch on a timeout.
async function settle(tasks) {
  const results = await Promise.allSettled(tasks)
  const errors = results.filter(r => r.status === 'rejected')
  if (errors.length) throw Error(errors.map(r => r.reason.message).join('\n'))
  return results.map(r => r.value)
}

export async function dispatch(sha, tag, commands, call, report) {
  const [head, refs] = await Promise.all([
    call('api', base + '/git/ref/heads/main', '--jq', '.object.sha'),
    call('api', base + '/git/matching-refs/tags/' + tag),
  ])
  assert.equal(head, sha, 'Remote main and local HEAD differ. Check the intended release commit.')
  assert(!JSON.parse(refs).some(ref => ref.ref === 'refs/tags/' + tag), tag + ' already exists. Bump the version first.')
  await settle(commands.map(async ({ platform, args }) => {
    try {
      const url = await call(...args)
      report(platform, url || '已发起，请在 Actions 核对运行编号。')
    } catch (error) {
      throw Error(platform + ' 未确认。先查看 Actions，再决定是否单独重试。\n' + error.message)
    }
  }))
}

async function inspect(call, id, platform, sha) {
  const path = base + '/actions/runs/' + id
  const run = JSON.parse(await call('api', path))
  assert(run.id === Number(id) && run.path === '.github/workflows/release.yml' &&
    run.repository.full_name === repository && run.repository.private === false &&
    run.head_repository.full_name === repository && run.event === 'workflow_dispatch' &&
    run.head_branch === 'main' && run.head_sha === sha &&
    run.status === 'completed' && run.conclusion === 'success', 'Unexpected source or unsuccessful run ' + id)
  const { jobs } = JSON.parse(await call('api', path + '/jobs?filter=latest'))
  const job = jobs.find(j => j.name === 'build (' + platform + ')')
  assert(job && Number.isSafeInteger(job.id) && job.run_id === run.id && job.head_sha === sha && job.conclusion === 'success',
    'Missing successful job for ' + platform + ' in run ' + id)
  const step = name => job.steps.find(s => s.name === name)?.conclusion
  assert(step('Package for local signing') === 'success' &&
    step('Package and verify the signed update') === 'skipped' &&
    step('Record package digests for the maintainer') === 'success', 'Expected local signing for ' + platform)
  return job
}

export function jobTiming(job) {
  // GitHub may copy a successful job into a later attempt with a newer created_at.
  // Do not turn that into a negative queue time or count skipped tests as work.
  const seconds = (start, end) => {
    const elapsed = (Date.parse(end) - Date.parse(start)) / 1000
    return Number.isFinite(elapsed) && elapsed >= 0 ? Math.round(elapsed) : null
  }
  const duration = (...names) => {
    const steps = job.steps.filter(s => names.includes(s.name) && s.conclusion === 'success')
    const times = steps.map(s => seconds(s.started_at, s.completed_at))
    return times.length && !times.includes(null) ? times.reduce((a, b) => a + b) : null
  }
  const parts = [
    ['启动等待', seconds(job.created_at, job.started_at)],
    ['编译', duration('Build without signing credentials')],
    ['打包', duration('Package for local signing')],
    ['安装与升级验证', duration('Verify Windows update and restart', 'Install and start the packaged Windows application',
      'Require an arm64-only Mac app and start it from the DMG')],
    ['构建机补跑检查', duration('Check staged build when main has no matching result')],
    ['任务执行', seconds(job.started_at, job.completed_at)],
  ]
  return parts.filter(([, n]) => n !== null).map(([label, n]) =>
    label + ' ' + Math.floor(n / 60) + 'm' + String(n % 60).padStart(2, '0') + 's').join(' · ')
}

export function checkFiles(folder, log, expected) {
  // Use the independently recorded job log, never a checksum supplied inside the ZIP.
  const hashes = [...log.matchAll(/^\d{4}-\d\d-\d\dT[\d:.]+Z ([a-f0-9]{64}) [ *]\.\/(Daybreak_[\w.-]+)\r?$/gm)]
  assert.deepEqual(hashes.map(m => m[2]).sort(), [...expected].sort(), 'Missing or ambiguous log digests')
  const files = readdirSync(folder, { withFileTypes: true })
  assert.deepEqual(files.map(f => f.name).sort(), [...expected].sort(), 'Unexpected artifact contents')
  const digests = Object.fromEntries(hashes.map(([, hash, name]) => [name, hash]))
  for (const file of files) {
    assert(file.isFile(), 'Only regular package files are allowed')
    const bytes = readFileSync(join(folder, file.name))
    assert(bytes.length > 0, 'Empty file ' + file.name)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digests[file.name], 'Changed file ' + file.name)
  }
  return digests
}

export async function collect(parent, tag, sha, ids, call = gh) {
  assert.match(tag, /^v\d+\.\d+\.\d+$/)
  assert.match(sha, /^[0-9a-f]{40}$/)
  assert(ids.length === 2 && ids.every(id => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))),
    'Expected the Windows and Mac run IDs, in that order')
  const output = join(parent, tag)
  assert(!existsSync(output), 'Refusing to replace ' + output)
  const pairs = [[win, [exe]], [mac, [update, dmg]]]
  const jobs = await settle(pairs.map(([platform], i) => inspect(call, ids[i], platform, sha)))
  mkdirSync(parent, { recursive: true })
  const root = realpathSync(parent)
  const temp = mkdtempSync(join(root, '.stage-'))
  const ready = join(temp, tag)
  try {
    mkdirSync(ready)
    const hashes = await settle(pairs.map(async ([platform, files], i) => {
      const folder = join(temp, platform)
      const [log] = await settle([
        call('api', base + '/actions/jobs/' + jobs[i].id + '/logs'),
        call('run', 'download', ids[i], '--repo', repository, '--name', 'release-' + platform, '--dir', folder),
      ])
      const digests = checkFiles(folder, log, files)
      for (const file of files) renameSync(join(folder, file), join(ready, file))
      return digests
    }))
    assert(!existsSync(output), 'Refusing to replace ' + output)
    renameSync(ready, output)
    return { hashes: Object.assign({}, ...hashes), timings: jobs.map(jobTiming) }
  } finally {
    assert.equal(dirname(realpathSync(temp)), root)
    assert(basename(temp).startsWith('.stage-'))
    rmSync(temp, { recursive: true, maxRetries: 3 })
  }
}

async function main([command, ...args]) {
  const git = (...params) => execFileSync('git', params, { encoding: 'utf8' }).trim()
  const sha = git('rev-parse', 'HEAD')
  const tag = execFileSync(process.execPath, ['scripts/release.mjs', 'validate'],
    { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: repository } }).trim()
  console.log(repository, tag, sha)
  if (command === 'stage') {
    const dry = args.includes('--dry-run')
    const selected = args.filter(arg => arg !== '--dry-run')
    assert(selected.length <= 1, 'Expected a single platform or both')
    const commands = stageCommands(sha, selected[0])
    if (dry) {
      for (const item of commands) console.log('gh ' + item.args.join(' '))
      return
    }
    assert(!git('status', '--porcelain'), 'Use a clean release checkout')
    return dispatch(sha, tag, commands, gh, console.log)
  }
  assert.equal(command, 'collect')
  assert(!git('status', '--porcelain'), 'Use a clean release checkout')
  const { hashes, timings } = await collect(resolve('artifacts/releases'), tag, sha, args)
  for (const [i, line] of timings.entries()) if (line) console.log([win, mac][i], line)
  console.log('两端产物已核对。请确认桌面回归和三项摘要，再按授权在本机签名。')
  console.log('powershell.exe -NoProfile -NonInteractive -File scripts/sign-staged.ps1' +
    ' -WindowsSha256 ' + hashes[exe] + ' -MacUpdateSha256 ' + hashes[update] + ' -MacDmgSha256 ' + hashes[dmg])
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1 })
}
