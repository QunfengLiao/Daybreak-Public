import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const base = JSON.parse(readFileSync(new URL('../src-tauri/tauri.conf.json', import.meta.url), 'utf8'))
export const trial = {
  identifier: 'app.daybreak.continuity',
  productName: 'Daybreak Trial',
  plugins: { updater: { endpoints: [] } },
  mainBinaryName: 'daybreak-trial',
  app: { windows: base.app.windows.map(window => ({ ...window, title: 'Daybreak · 独立体验版' })) },
}

assert.notEqual(trial.identifier, base.identifier)
assert.notEqual(trial.identifier, 'app.daybreak.reacttrial')

// The previous developer instance may still be running on 1422.
export const trialDev = {
  ...trial,
  build: { devUrl: 'http://localhost:1432', beforeDevCommand: 'pnpm dev --mode desktop --port 1432' },
}
