// Lightweight decisions for Actions. Missing history always selects the full build.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === 'scope') console.log('desktop=' + desktopRequired(process.env.BASE_SHA))
  else throw Error('Unknown CI command')
}
