// Lightweight decisions for Actions. Missing history always selects the full build.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repository = 'QunfengLiao/Daybreak-Public'
export const runners = { 'windows-x86_64': 'windows-latest', 'darwin-aarch64': 'macos-latest' }

const docs = new Set([
  'README.md', 'README.en.md', 'AGENTS.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'PRIVACY.md', 'SECURITY.md',
  'controls/README.md', 'scripts/illustrations/README.md', '.github/pull_request_template.md',
  'docs/architecture.md', 'docs/development.md', 'docs/engineering.md', 'docs/guide.md',
  'docs/publish.md', 'docs/updates.md',
])

export function desktopRequired(base, diff = changedFiles) {
  if (!/^[a-f0-9]{40}$/.test(base) || /^0+$/.test(base)) return true
  try {
    const paths = diff(base)
    // NOTICE.md, docs/assets.md and the release notes are distribution inputs.
    return !paths.length || paths.some(path => !docs.has(path) && !/^docs\/images\/[\w-]+\.webp$/.test(path))
  } catch {
    return true
  }
}

function changedFiles(base) {
  // Include both sides of renames, deleted files and every commit in the push.
  return execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', base, 'HEAD', '--'],
    { encoding: 'utf8' }).split('\0').filter(Boolean)
}

export function releaseMatrix(platform, expected, sha, signing) {
  assert.match(sha, /^[0-9a-f]{40}$/)
  if (expected) assert.equal(sha, expected, 'The default branch moved. Recheck the source commit.')
  assert(platform === 'both' || Object.hasOwn(runners, platform), 'Unsupported platform')
  assert(!signing || platform === 'both', 'Publishing requires both platforms')
  const keys = platform === 'both' ? Object.keys(runners) : [platform]
  return { include: keys.map(platform => ({ os: runners[platform], platform })) }
}

// Only reuse the actual pnpm check step on the same runner type, never a PR,
// a green docs-only workflow or a previous attempt of a rerun.
export async function verified(sha, platform, api = readActions) {
  if (!/^[0-9a-f]{40}$/.test(sha) || !Object.hasOwn(runners, platform)) return false
  try {
    const { workflow_runs: runs } = await api('workflows/check.yml/runs?event=push&branch=main&head_sha=' + sha)
    const run = runs[0]
    if (run?.event !== 'push' || run.path !== '.github/workflows/check.yml' ||
        run.repository.full_name !== repository || run.head_repository.full_name !== repository ||
        run.head_branch !== 'main' || run.head_sha !== sha || !healthy(run)) return false
    const { jobs } = await api('runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs')
    return jobs.some(job => job.name === 'verify (' + runners[platform] + ')' &&
      job.head_sha === sha && job.run_id === run.id && healthy(job) &&
      job.steps.some(step => step.name === 'Typecheck and test' && step.conclusion === 'success'))
  } catch {
    // An unavailable Actions API costs one local check, never a missing check.
    return false
  }
}

function healthy(item) {
  return (item.status === 'completed' && item.conclusion === 'success') ||
    (item.status === 'in_progress' && item.conclusion === null)
}

async function readActions(path) {
  const result = await fetch('https://api.github.com/repos/' + repository + '/actions/' + path, {
    headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN },
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  })
  if (!result.ok) throw Error('Cannot read Actions status')
  return result.json()
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = process.env
  if (process.argv[2] === 'scope') console.log('desktop=' + desktopRequired(env.BASE_SHA))
  else if (process.argv[2] === 'matrix') {
    const matrix = releaseMatrix(env.REQUESTED_PLATFORM, env.EXPECTED_SHA, env.GITHUB_SHA, env.SIGNING === 'true')
    console.log('matrix=' + JSON.stringify(matrix))
  } else if (process.argv[2] === 'reuse') {
    const reuse = await verified(env.GITHUB_SHA, env.PLATFORM)
    console.error(reuse ? 'Reusing successful pnpm check for this commit and platform.' : 'Running pnpm check here.')
    console.log('verified=' + reuse)
  } else throw Error('Unknown CI command')
}
