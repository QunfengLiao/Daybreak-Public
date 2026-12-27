import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import jsQR from 'jsqr'

const folder = resolve('test-results/posters')

// WebView2 may encode toBlob and toDataURL with different PNG filters.
// Compare the decoded print at native resolution, including every alpha byte.
async function samePrint(page, preview, copy) {
  assert.equal(copy.toString('hex', 0, 8), '89504e470d0a1a0a', 'Expected a PNG')
  assert.deepEqual(copy.subarray(16, 24), preview.subarray(16, 24), 'Poster dimensions changed')
  const mismatch = await page.evaluate(async sources => {
    async function decode(src) {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data
    }
    const [a, b] = await Promise.all(sources.map(decode))
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return { pixel: Math.floor(i / 4), channel: 'RGBA'[i % 4], expected: a[i], actual: b[i] }
    }
    return null
  }, [preview, copy].map(data => 'data:image/png;base64,' + data.toString('base64')))
  assert.equal(mismatch, null, 'Print differs from preview: ' + JSON.stringify(mismatch))
  if (!preview.equals(copy)) console.log('✓ matching RGBA pixels with distinct PNG encodings')
}

// Exercise the real compositor with synthetic entries only. No OS clipboard writes,
// no save dialogs, no privileged filesystem commands in the WebView.
export async function posterChecks({ runWindow, button, visit, screenshot, download }) {
  await mkdir(folder, { recursive: true })
  await runWindow(async (p) => {
    await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await button(p, '翻开手帐').click()
    await p.locator('#plan-title').waitFor()
    const day = await p.locator('.week [aria-pressed=true]').getAttribute('aria-label')
    const subjects = ['整理旅行照片', '在街角寄明信片', '和朋友散步', '私人事项不可入图']
    const share = p.getByRole('dialog', { name: '分享日签' })
    const note = share.locator('.share-note')
    const heading = share.locator('.share-title')
    const code = share.getByRole('switch', { name: '附下载二维码' })
    const cmd = (name) => button(share, name).click()
    const close = async () => {
      await cmd('关闭日签')
      await share.waitFor({ state: 'hidden' })
    }
    const ready = async () => {
      await share.locator('canvas').waitFor()
      await p.waitForFunction(
        () =>
          !document.querySelector('.share-actions button')?.disabled &&
          !!document.querySelector('.share-preview canvas'),
      )
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    }
    async function poster(name, height = 1440) {
      await ready()
      const out = await share.locator('canvas').evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { url: el.toDataURL('image/png'), width: el.width, height: el.height, ratio: r.width / r.height }
      })
      assert.equal(out.width, 1080)
      assert.equal(out.height, height)
      assert(Math.abs(out.ratio - 1080 / height) < 0.015, 'preview aspect ratio changed')
      const data = Buffer.from(out.url.split(',')[1], 'base64')
      assert(data.length > 10000)
      assert.equal(data.readUInt32BE(16), 1080)
      assert.equal(data.readUInt32BE(20), height)
      await writeFile(join(folder, name + '.png'), data)
      console.log('✓ poster', name)
      return data
    }
    async function scan(bytes, expected, scaled = false) {
      // Reload the actual PNG, then optionally simulate a compressed chat image.
      // Only send the footer pixels to the independent decoder in Node.
      const { rgba, size } = await p.evaluate(async ({ src, scaled }) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const canvas = document.createElement('canvas')
        const scale = scaled ? 0.5 : 1
        canvas.width = img.width * scale
        canvas.height = img.height * scale
        const c = canvas.getContext('2d')
        c.drawImage(img, 0, 0, canvas.width, canvas.height)
        if (scaled) {
          img.src = canvas.toDataURL('image/jpeg', 0.68)
          await img.decode()
          c.drawImage(img, 0, 0)
        }
        const size = 300 * scale
        const data = c.getImageData(canvas.width - size, canvas.height - size, size, size).data
        let raw = ''
        for (let i = 0; i < data.length; i += 8192) raw += String.fromCharCode(...data.subarray(i, i + 8192))
        return { rgba: btoa(raw), size }
      }, { src: 'data:image/png;base64,' + bytes.toString('base64'), scaled })
      assert.equal(jsQR(new Uint8ClampedArray(Buffer.from(rgba, 'base64')), size, size)?.data, expected)
    }
    // Record actual glyph runs, independent of hidden editor controls.
    const record = () =>
      p.evaluate(() => {
        const original = CanvasRenderingContext2D.prototype.fillText
        window.drawn = []
        CanvasRenderingContext2D.prototype.fillText = function (...args) {
          if (this.canvas.width === 1080) window.drawn.push(String(args[0]))
          return original.apply(this, args)
        }
      })
    await record()
    // Reject malformed data before any picker opens. Both raw request headers
    // have to reach Rust for the invalid_page result.
    const rejection = await p.evaluate(async (day) => {
      try {
        await window.__TAURI_INTERNALS__.invoke('save_poster', new Uint8Array([3, 1]), {
          headers: { 'x-daybreak-date': day, 'x-daybreak-pages': '1' },
        })
      } catch (err) {
        return String(err)
      }
    }, day)
    assert.equal(rejection, 'invalid_page')
    const clear = () =>
      p.evaluate(() => {
        window.drawn = []
      })
    const ink = () => p.evaluate(() => window.drawn.join(' '))
    for (const [i, subject] of subjects.entries()) {
      if (i) await button(p, '添加计划').click()
      await p.locator('#plan-title').fill(subject)
      await p.locator('#plan-title').press('Control+Enter')
      await button(p, '添加计划').waitFor()
    }
    const tick = async (name) => {
      const target = p.getByRole('checkbox', { name, exact: true })
      if (!(await target.count()))
        await p
          .locator('.plan-page button')
          .filter({ hasText: /还有.*件/ })
          .click()
      await target.click()
      await p.waitForFunction(() => !document.querySelector('[aria-label="分享计划"]')?.disabled)
    }
    // The primary plan always stays on the visible list.
    for (let i = 0; i < subjects.length; i++) {
      const open = p.locator('.plan-rows [role=checkbox][aria-checked=false]').first()
      await open.waitFor()
      await tick(await open.getAttribute('aria-label'))
    }
    await p.getByText(/计划都完成了/).waitFor()
    await screenshot(p, 'share-plan-entry')
    await button(p, '分享计划').click()
    const preview = await poster('01-finished')
    assert(!(await ink()).includes('私人事项'))
    await screenshot(p, 'share-plan')
    await scan(preview, undefined)
    if (download) {
      assert.equal(await code.isChecked(), false)
      await code.focus()
      await p.keyboard.press('Space')
      const stamped = await poster('qr-plan')
      assert(!(await ink()).includes('私人事项'))
      await scan(stamped, download)
      await scan(stamped, download, true)
      await screenshot(p, 'share-qr-plan')
      await code.click()
      await samePrint(p, preview, await poster('qr-restored'))
    } else assert.equal(await code.count(), 0)
    // Replace just the final clipboard write, with an in-memory PNG comparison.
    const supportsClipboard = await p.evaluate(() => {
      if (typeof navigator.clipboard?.write !== 'function' || !window.ClipboardItem) return false
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          async write(items) {
            window.copiedPoster = await items[0].getType('image/png')
          },
        },
      })
      return true
    })
    assert(supportsClipboard, 'WebView2 does not expose image clipboard support')
    async function copyProof() {
      await p.evaluate(() => { window.copiedPoster = null })
      await cmd('复制图片')
      await share.getByText(/图片已复制/).waitFor({ timeout: 15000 })
      // Compare against the PNG we actually saved. Re-encoding a second canvas
      // inside the mock clipboard write can delay the application's completion.
      const copied = await p.evaluate(async () => {
        const blob = window.copiedPoster
        if (blob?.type !== 'image/png') return null
        const reader = new FileReader()
        return new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result)
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(blob)
        })
      })
      assert(copied?.startsWith('data:image/png;base64,'), 'Clipboard must contain a PNG')
      return Buffer.from(copied.split(',')[1], 'base64')
    }
    await samePrint(p, preview, await copyProof())
    if (download) {
      await code.click()
      const bytes = await copyProof()
      await samePrint(p, await poster('qr-copy'), bytes)
      await scan(bytes, download)
      await code.click()
    }
    await share.locator('summary').click()
    for (const text of subjects.slice(0, 3)) await share.getByLabel(text, { exact: true }).check()
    await poster('02-list')
    assert((await ink()).includes(subjects[0]) && !(await ink()).includes(subjects[3]))
    await cmd('杂志封面')
    await poster('03-magazine')
    await cmd('1:1')
    await poster('04-square', 1080)
    if (download) {
      await code.click()
      await scan(await poster('qr-press-square', 1080), download, true)
    }
    await p.setViewportSize({ width: 370, height: 530 })
    await screenshot(p, 'share-mobile')
    assert(await share.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await close()
    await p.setViewportSize({ width: 1060, height: 800 })
    await visit(p, 'journal')
    const story = '巷口新开了一家面包店。\n店门还没开，小黑猫已经等在台阶上了。\n我把车停下，陪它晒了十分钟太阳。'
    await p.locator('#journal-text').fill(story)
    await p.locator('#journal-photo').setInputFiles(resolve('public/postcards/p11.webp'))
    await p.locator('.journal-print img').waitFor()
    await clear()
    await button(p, '分享手记').click()
    await ready()
    if (download) assert.equal(await code.isChecked(), false, 'The choice must reset on reopening')
    assert(!(await ink()).includes('面包店'))
    assert(!(await note.inputValue()).includes('台阶'))
    await share.getByLabel('摘录手记').check()
    await heading.fill('在开门之前')
    await cmd('配图 · 早班电车')
    await poster('05-journal')
    await screenshot(p, 'share-journal')
    await cmd('选用私人照片')
    await cmd('配图 · 手记照片')
    await cmd('电影画幅')
    await cmd('9:16')
    await poster('06-diary-photo', 1920)
    if (download) {
      await code.click()
      await scan(await poster('qr-private-photo', 1920), download, true)
      await code.click()
    }
    await cmd('纸上手帐')
    await cmd('3:4')
    await cmd('配图 · 早班电车')
    await note.fill(
      [
        story,
        '八点差三分，门里传来一串钥匙声。\n小黑猫的耳朵转了一下，眼睛还闭着。',
        '一个系蓝围裙的姑娘探出头来。\n她把一把木椅搬到檐下，拍了拍椅面。\n小黑猫熟门熟路地跳了上去。',
        '“它每天都来吗？”\n“来了快两年。以前这里是家书店。”',
        '我想起来了。旧书店门口也有把木椅。\n夏天，老板总把一摞书摆在椅子上，\n用一块石头压住书页。',
        '原来店换了，椅子还在。\n小黑猫也还在。',
        '买完面包，我又去看了一眼。\n它把两只前爪整整齐齐地叠在胸前，\n下巴搁在椅背上。',
        '明早带本书来读吧。\n坐在台阶上，就读十分钟。',
      ].join('\n\n'),
    )
    await poster('07-long')
    await cmd('下一张日签')
    await poster('08-long-p2')
    await cmd('下一张日签')
    await poster('17-ending')
    assert((await ink()).includes('就读十分钟'))
    assert(await button(share, '下一张日签').isDisabled())
    if (download) {
      await code.click()
      await cmd('下一张日签')
      await scan(await poster('qr-continuation'), download, true)
      await clear()
      for (let i = 0; i < 5 && await button(share, '下一张日签').isEnabled(); i++) await cmd('下一张日签')
      assert(await button(share, '下一张日签').isDisabled())
      await scan(await poster('qr-last'), download)
      assert((await ink()).includes('就读十分钟'))
    }
    await close()
    assert.equal(await p.locator('#journal-text').inputValue(), story)
    // Seed the same validated repository used by the editor.
    await p.evaluate(async (day) => {
      const when = (n) => {
        const stamp = new Date(day + 'T12:00:00Z')
        stamp.setUTCDate(stamp.getUTCDate() + n)
        return stamp.toISOString().slice(0, 10)
      }
      const b = when(12)
      const events = [
        {
          title: '妈妈的生日',
          mode: 'birthday',
          date: '',
          repeat: { calendar: 'solar', month: Number(b.slice(5, 7)), day: Number(b.slice(8)), leap: false },
        },
        { title: '和你在一起', mode: 'together', date: when(-520) },
        { title: '去看海', mode: 'until', date: when(27) },
        { title: '第一份工作', mode: 'since', date: when(-1234) },
        { title: '纪念日', mode: 'annual', date: when(-365) },
      ].map((event) => ({ ...event, id: crypto.randomUUID(), remind: -1 }))
      await window.__TAURI_INTERNALS__.invoke('save_page', { revision: 0, page: { kind: 'life', events } })
    }, day)
    await p.reload()
    await record()
    await visit(p, 'life')
    await button(p, '分享妈妈的生日').waitFor()
    await screenshot(p, 'share-life-entry')
    await clear()
    await button(p, '分享妈妈的生日').click()
    await ready()
    if (download) assert.equal(await code.isChecked(), false)
    assert(!(await ink()).includes('妈妈'))
    assert((await ink()).split(' ').includes('12'))
    assert((await ink()).includes('截至'))
    await clear()
    await cmd('不显示')
    await ready()
    assert(!(await ink()).includes('截至'))
    assert(!(await ink()).includes(day.slice(0, 4)))
    await clear()
    await cmd('生日日期')
    await ready()
    assert((await ink()).includes('生日  '))
    await share.getByLabel('使用日子的原名').check()
    await note.fill('今年想亲手给你做一个草莓蛋糕。')
    await poster('09-birthday')
    await screenshot(p, 'share-birthday')
    await close()
    await button(p, '分享和你在一起').click()
    await clear()
    await share.getByLabel('使用日子的原名').check()
    await poster('10-together')
    assert((await ink()).includes('520'))
    if (download) {
      await code.click()
      await scan(await poster('qr-together'), download, true)
      await screenshot(p, 'share-qr-together')
      await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
      await p.setViewportSize({ width: 390, height: 844 })
      await screenshot(p, 'share-qr-portrait')
      await p.setViewportSize({ width: 1060, height: 800 })
      await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
      await code.click()
    }
    await cmd('纸上手帐')
    await cmd('相伴起点')
    await poster('11-together-paper')
    assert((await ink()).includes('相伴始于'))
    await cmd('记录日期')
    await cmd('杂志封面')
    await cmd('9:16')
    await poster('12-together-long', 1920)
    await close()
    await button(p, '分享去看海').click()
    await share.getByLabel('使用日子的原名').check()
    await cmd('杂志封面')
    await cmd('目标日期')
    await poster('13-countdown')
    await cmd('电影画幅')
    await cmd('1:1')
    await poster('14-film-square', 1080)
    await close()
    await button(p, '分享第一份工作').click()
    await share.getByLabel('使用日子的原名').check()
    await poster('15-since')
    await close()
    await button(p, '分享纪念日').click()
    await poster('16-anniversary')
    await p.setViewportSize({ width: 390, height: 800 })
    await screenshot(p, 'share-portrait')
    await close()
    await screenshot(p, 'share-life-small')
  })
}
