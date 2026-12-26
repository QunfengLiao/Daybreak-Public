// Render vector originals at print resolution. No network, no runtime SVG parser or external assets.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { studio } from './illustrations/studio.mjs'
import plates from './illustrations/plates.mjs'

const editions = JSON.parse(await readFile('src/features/postcards/editions.json', 'utf8'))
assert.equal(plates.length, editions.length)
const selected = new Set(process.argv.slice(2))
const dir = 'public/postcards'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CONTROLS_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome') })
try {
  const page = await browser.newPage({ offline: true })
  let total = 0
  for (const [i, paint] of plates.entries()) {
    const { id } = editions[i]
    if (selected.size && !selected.has(id)) continue
    const markup = paint(studio(i))
    assert(!/undefined|NaN/.test(markup), id)
    const uri = await page.evaluate(async content => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1200" viewBox="0 0 480 400">' + content + '</svg>'
      const canvas = document.createElement('canvas')
      canvas.width = 1440
      canvas.height = 1200
      const ctx = canvas.getContext('2d')
      const image = new Image()
      image.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg)
      await image.decode()
      ctx.drawImage(image, 0, 0)
      return canvas.toDataURL('image/webp', 0.94)
    }, markup)
    assert(uri.startsWith('data:image/webp;base64,'), id)
    const image = Buffer.from(uri.split(',')[1], 'base64')
    await writeFile(dir + '/' + id + '.webp', image)
    total += image.length
  }
  assert(total > 0)
  console.log('Rendered', total, 'bytes of Daybreak artwork')
} finally {
  await browser.close()
}
