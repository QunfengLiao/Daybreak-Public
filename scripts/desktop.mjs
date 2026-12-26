import './toolchain.mjs'
import { trialDev } from './edition.mjs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
if (args[0] === 'trial') {
  args.splice(0, 1, 'dev', '--config', JSON.stringify(trialDev))
}
const result = spawnSync(process.execPath, [
  resolve('node_modules/@tauri-apps/cli/tauri.js'), ...args,
], { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
