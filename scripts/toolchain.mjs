// The standard setup uses the system Rust toolchain. A Windows workstation
// without a system Rust installation may opt into a project-local GNU toolchain.
import { existsSync, readFileSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'

const local = resolve('.tools/mingw.txt')
if (process.platform === 'win32' && existsSync(local)) {
  const mingw = readFileSync(local, 'utf8').trim()
  process.env.PATH = [resolve('.tools/rust/bin'), mingw, process.env.PATH].join(delimiter)
  process.env.CARGO_HOME = resolve('.tools/cargo')
  process.env.RUSTFLAGS = [process.env.RUSTFLAGS, '-C link-self-contained=yes'].filter(Boolean).join(' ')
  process.env.CARGO_PROFILE_DEV_DEBUG ??= '0'
  process.env.CARGO_PROFILE_TEST_DEBUG ??= '0'
  process.env.CARGO_BUILD_JOBS ??= '6'
}
