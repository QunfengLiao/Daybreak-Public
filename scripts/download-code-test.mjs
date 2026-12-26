import assert from 'node:assert/strict'
import test from 'node:test'
import jsQR from 'jsqr'
import { downloadCode, downloadPage, testDownloadPage } from './download-code.mjs'

test('No link before launch. Never encode a custom destination or an identifier.', () => {
  assert.equal(downloadCode(), null)
  assert.equal(downloadCode(''), null)
  assert.throws(() => downloadCode(downloadPage, true))
  for (const url of [testDownloadPage, downloadPage + '?id=123', 'https://example.com/', 'file:///tmp/data',
    'https://liaoqunfeng.asia.example.org/daybreak/#download', downloadPage.replace('https:', 'http:')]) {
    assert.throws(() => downloadCode(url))
  }
})

test('Both the reserved address and the isolated QA address round-trip offline', () => {
  assert.equal(downloadPage, 'https://liaoqunfeng.asia/daybreak/#download')
  for (const url of [downloadPage, testDownloadPage]) {
    const { rows } = downloadCode(url, url === testDownloadPage)
    const width = (rows.length + 8) * 4
    assert.ok(width <= 180)
    const rgba = new Uint8ClampedArray(width * width * 4).fill(255)
    for (let y = 16; y < width - 16; y++) {
      for (let x = 16; x < width - 16; x++) {
        if (rows[(y >> 2) - 4][(x >> 2) - 4] === '1') {
          const offset = (x + width * y) * 4
          rgba.fill(0, offset, offset + 3)
        }
      }
    }
    assert.equal(jsQR(rgba, width, width)?.data, url)
  }
})
