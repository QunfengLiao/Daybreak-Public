import './toolchain.mjs'
import { execFileSync } from 'node:child_process'

const run = (...args) => execFileSync('cargo', args, {cwd: 'src-tauri', stdio: 'inherit'})
run('fmt', '--check')
run('clippy', '--locked', '--all-targets', '--', '-D', 'warnings')
run('test', '--locked')
