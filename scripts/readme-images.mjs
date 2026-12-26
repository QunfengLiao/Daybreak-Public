// Only the known, fictional examples created by scripts/ui-test.mjs are eligible.
// Do not accept arbitrary directories, photos or desktop screenshots.
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const samples = [
  ['react/share-plan-entry', 'today', 1060],
  ['posters/01-finished', 'done', 750],
  ['posters/05-journal', 'journal', 720],
  ['posters/09-birthday', 'birthday', 720],
  ['posters/10-together', 'together', 720],
  ['posters/13-countdown', 'trip', 720],
  ...['paper', 'petal', 'coast', 'lilac', 'editorial', 'poster', 'cinema', 'forest'].map(key =>
    ['react/plate-' + key, 'paper-' + key, 720]),
]
const browser = await chromium.launch({ channel: process.env.DAYBREAK_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome') })
try {
  const page = await browser.newPage({ offline: true })
  const ready = []
  for (const [source, name, width] of samples) {
    const png = await readFile('test-results/' + source + '.png')
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a')
    const ui = source.startsWith('react/')
    assert.equal(png.readUInt32BE(16), ui ? 1060 : 1080)
    assert.equal(png.readUInt32BE(20), ui ? 800 : 1440)
    const uri = await page.evaluate(async ([input, w]) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + input
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = Math.round(image.naturalHeight / image.naturalWidth * w)
      const pen = canvas.getContext('2d')
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', 0.94)
    }, [png.toString('base64'), width])
    assert(uri.startsWith('data:image/webp;base64,'))
    ready.push([name, Buffer.from(uri.split(',')[1], 'base64')])
  }
  await mkdir('docs/images', { recursive: true })
  for (const [name, data] of ready) await writeFile('docs/images/' + name + '.webp', data)
  console.log('Review ' + ready.length + ' fictional examples in docs/images before committing.')
} finally {
  await browser.close()
}
