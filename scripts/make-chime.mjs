// A single struck ceramic notification sound. No samples or external codecs.
// Render once, then ship a local WAV so the WebView can play it offline.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

const file = new URL('../src/assets/chime.wav', import.meta.url)
const rate = 32000
const samples = Math.round(rate * 1.55)
const out = Buffer.alloc(44 + samples * 2)
out.write('RIFF')
out.writeUInt32LE(out.length - 8, 4)
out.write('WAVEfmt ', 8)
out.writeUInt32LE(16, 16)
out.writeUInt16LE(1, 20) // PCM
out.writeUInt16LE(1, 22) // mono
out.writeUInt32LE(rate, 24)
out.writeUInt32LE(rate * 2, 28)
out.writeUInt16LE(2, 32)
out.writeUInt16LE(16, 34)
out.write('data', 36)
out.writeUInt32LE(out.length - 44, 40)

// Inharmonic partials start together. The soft attack and short tail avoid clicks.
const modes = [[946, 0.34, 4.4], [949, 0.09, 5.6], [2474, 0.12, 10], [4097, 0.045, 23]]
for (let i = 0; i < samples; i++) {
  const t = i / rate
  const gain = (1 - Math.exp(-t * 370)) * Math.min(1, (samples - 1 - i) / (0.08 * rate))
  let value = 0
  for (const [frequency, amplitude, decay] of modes) {
    value += amplitude * Math.sin(2 * Math.PI * frequency * t) * Math.exp(-decay * t)
  }
  out.writeInt16LE(Math.round(value * gain * 32767), 44 + i * 2)
}

if (process.argv.includes('--check')) {
  assert(readFileSync(file).equals(out), 'Regenerate the notification with node scripts/make-chime.mjs')
} else {
  writeFileSync(file, out)
}
