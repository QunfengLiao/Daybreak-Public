import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { groupChecks } from './group-test.mjs'
import { pictureChecks } from './picture-test.mjs'

// Reproduce the Windmill Island regression without a network connection.
// Store only synthetic test frames in a fresh WebView profile.
async function cachedPhotography({ runWindow, button }) {
  const catalog = JSON.parse(await readFile('src/features/postcards/photography.json', 'utf8'))
  const date = '2026-12-29'
  const photos = catalog.slice(8, 15)
  await runWindow(async p => {
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.clock.setFixedTime(new Date(2026, 11, 29, 10))
    await p.context().setOffline(true)
    await p.evaluate(async date => {
      await window.__TAURI_INTERNALS__.invoke('open_notebook', {today:date})
      localStorage.setItem('daybreak.visited', '1')
    }, date)
    const expected = p.locator('.print-name span')
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('daybreak.gallery.v1')))
    const cache = items => p.evaluate(async items => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('daybreak-postcards', 1)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 392
      const ctx = canvas.getContext('2d')
      await new Promise((resolve, reject) => {
        const tx = db.transaction('pictures', 'readwrite')
        tx.oncomplete = resolve
        tx.onabort = () => reject(tx.error)
        for (const {id,chapter,title} of items) {
          ctx.fillStyle = '#205349'
          ctx.fillRect(0, 0, 512, 392)
          ctx.fillStyle = '#fff'
          ctx.fillText(id, 50, 40)
          tx.objectStore('pictures').put({ id, chapter, title, author:'Fixture', caption:'', src:canvas.toDataURL('image/jpeg') })
        }
      })
      db.close()
    }, items)
    await p.reload()
    await expected.filter({hasText:'风车岛'}).waitFor()
    await cache([photos[1]])
    await p.evaluate(() => localStorage.setItem('daybreak.gallery.v1',
      JSON.stringify({mode:'online', choices:{}, history:{}, favorites:{}})))
    await p.reload()
    await p.getByText('暂用缓存', {exact:true}).waitFor()
    assert.equal(await expected.innerText(), photos[1].title)
    assert.equal((await state()).history[date], undefined)
    assert(await button(p, '下一张').isDisabled())
    await p.locator('.picture-strip').click()
    const viewer = p.getByRole('dialog', {name:'图片预览'})
    await viewer.waitFor()
    assert.equal(await button(viewer,'预览下一张').count(), 0)
    await button(viewer,'关闭图片预览').click()
    await viewer.waitFor({state:'hidden'})
    await cache(photos.slice().reverse())
    await p.reload()
    await expected.filter({hasText:photos[0].title}).waitFor()
    assert.equal(await p.locator('.picture-strip img').count(), 7)
    for (let n = 0; n < 8; n++) {
      await button(p,'下一张').click()
      assert.equal(await expected.innerText(), photos[(n + 1) % 7].title)
    }
    await p.reload()
    await expected.filter({hasText:photos[1].title}).waitFor()
    await p.getByText('本日自选', {exact:true}).waitFor()
    await button(p,'打开明信片册').click()
    await button(p,'恢复当天安排').click()
    await button(p,'关闭明信片册').click()
    assert.equal(await expected.innerText(), photos[0].title)
  })
}

export async function postcardChecks({ runWindow, button, screenshot }) {
  await runWindow(async p => {
    await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await button(p, '翻开手帐').click()
    const label = button(p, '打开明信片册')
    const close = button(p, '关闭明信片册')
    const caption = async () => (await label.innerText()).trim()
    const first = await caption()
    assert(first)
    const line = p.locator('.daily-line')
    const original = await line.innerText()
    const active = p.locator('.picture-strip > [aria-hidden=false]')
    await active.evaluate(el => (el.querySelector('img') || el).decode())
    await screenshot(p, 'postcard-home')
    await pictureChecks({p, button, screenshot})
    await button(p, '收藏明信片').click()
    await label.click()
    const album = p.getByRole('dialog', { name: '明信片册' })
    const tab = name => button(album, name).click()
    const mode = name => album.locator('.print-modes button').filter({ hasText:name })
    assert((await album.locator('.print-thumb').count()) >= 52)
    await screenshot(p, 'postcard-list')
    await tab('收藏')
    assert.equal(await album.locator('.print-thumb').count(), 1)
    await tab('年册')
    assert.equal(await album.locator('.print-thumb').count(), 1)
    await tab('选图')
    await tab('雪山小屋')
    await tab('固定这张')
    await close.click()
    assert.equal(await caption(), '雪山小屋')
    assert.equal(await line.innerText(), original)
    await p.reload()
    await label.waitFor()
    assert.equal(await caption(), '雪山小屋')
    await label.click()
    await tab('换图方式')
    await mode('每日精选').click()
    await close.click()
    assert.equal(await caption(), first)
    await button(p,'下一张').click()
    const second = await caption()
    assert.notEqual(second, first)
    await p.reload()
    assert.equal(await caption(), second)
    assert.equal(await line.innerText(), original)
    await label.click()
    await tab('换图方式')
    await album.locator('input[type=file]').setInputFiles([
      resolve('public/postcards/p10.webp'), resolve('public/postcards/p11.webp'),
    ])
    await album.locator('.album-entry').nth(1).waitFor()
    await mode('我的相册').click()
    await screenshot(p, 'postcard-personal')
    await p.setViewportSize({ width:370, height:530 })
    await screenshot(p, 'postcard-mobile')
    assert(await album.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    await close.click()
    assert.equal(await caption(), '相册照片')
    assert.equal(await line.innerText(), original)
    await p.reload()
    await p.locator('.print-name span').filter({ hasText: '相册照片' }).waitFor()
    await label.click()
    await tab('换图方式')
    await tab('移除照片 1')
    await tab('移除')
    await album.locator('.album-entry').nth(1).waitFor({state:'detached'})
    await mode('每日精选').click()
    await close.click()
    assert.equal(await caption(), first)
    await p.setViewportSize({width:1060,height:800})
    const live = process.argv.includes('--live-photos')
    await label.click()
    await tab('换图方式')
    await p.context().setOffline(true)
    try {
      await p.waitForFunction(() => !navigator.onLine)
      await mode('每日摄影').click()
      await album.getByText('本日照片未缓存 · 已存 0 / 7 天').waitFor()
      await screenshot(p,'postcard-fallback')
      await close.click()
      assert.equal(await caption(), '每日摄影')
      assert.equal(await line.innerText(), original)
      await button(p,'重新取图').waitFor()
      assert.equal(await p.locator('.picture-strip img').count(), 0)
      assert(await button(p,'下一张').isDisabled())
      await screenshot(p,'postcard-empty')
      await label.click()
      await tab('换图方式')
      if (!live) await mode('每日精选').click()
    } finally { await p.context().setOffline(false) }
    if (live) {
      await album.getByText('本日照片已存本机 · 已存 7 / 7 天').waitFor({timeout:95000})
      await screenshot(p, 'postcard-online')
      await close.click()
      const photo = await caption()
      assert.notEqual(photo, first)
      await p.context().setOffline(true)
      try {
        await p.reload()
        await p.locator('.print-name span').filter({hasText:photo}).waitFor()
        await active.evaluate(el => el.decode())
        await screenshot(p, 'postcard-offline')
        await pictureChecks({p, button, screenshot, live:true})
      } finally { await p.context().setOffline(false) }
    }
  })
  await cachedPhotography({ runWindow, button })
  await groupChecks({ runWindow, button, screenshot })
  await runWindow(p => dailyLineChecks(p, button, screenshot))
}

async function dailyLineChecks(p, button, screenshot) {
  await p.clock.setFixedTime(new Date(2026, 11, 27, 10))
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.context().setOffline(true)
  // Exercise the real copy handler without replacing the user's clipboard.
  await p.addInitScript(() => Object.defineProperty(navigator.clipboard, 'writeText', {
    value: async text => {
      if (window.denyCopy) throw new DOMException('Denied', 'NotAllowedError')
      window.copied = text
    },
  }))
  await p.evaluate(async () => {
    await window.__TAURI_INTERNALS__.invoke('open_notebook', { today: '2026-12-27' })
    localStorage.setItem('daybreak.visited', '1')
  })
  await p.reload()
  const line = p.getByRole('button', { name: /^复制每日一句/ })
  const today = await line.innerText()
  assert.equal(today, '烟花散了，我们还在桥上吹风。')
  const capture = async (width, height, name) => {
    await p.setViewportSize({ width, height })
    await p.mouse.move(3, 4)
    await line.scrollIntoViewIfNeeded()
    await screenshot(p, 'line-' + name)
    assert(await line.evaluate(el => {
      const box = el.getBoundingClientRect()
      const card = el.closest('.postcard-stage').querySelector('.postcard').getBoundingClientRect()
      const leaf = el.closest('.print-leaf').getBoundingClientRect()
      const weeks = el.nextElementSibling.getBoundingClientRect()
      return box.left >= leaf.left - 1 && box.right <= leaf.right + 1 &&
        box.top >= card.bottom - 1 && box.bottom <= leaf.bottom + 1 &&
        (box.top >= weeks.bottom - 1 || box.bottom <= weeks.top + 1) &&
        el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1
    }), 'Daily line clipped or overlapped at ' + name)
  }
  await capture(1060, 800, 'today')
  await capture(390, 820, 'mobile')
  await capture(320, 568, 'small')
  await capture(821, 480, 'short')
  await capture(1760, 990, 'wide')
  await p.setViewportSize({ width:1060, height:800 })
  await button(p, '安排下一天').click()
  await button(p, '今天').waitFor()
  assert.notEqual(await line.innerText(), today)
  await capture(1060, 800, 'next')
  await button(p, '今天').click()
  assert.equal(await line.innerText(), today)
  await button(p, '切换到深色').click()
  await capture(1060, 800, 'dark')

  await line.press('Enter')
  await p.getByText('已复制这句话').waitFor()
  assert.equal(await p.evaluate(() => window.copied), today)
  await p.evaluate(() => { window.denyCopy = true })
  await line.click()
  await p.getByText('复制失败，请重试').waitFor()
  assert.equal(await line.innerText(), today)
  await button(p, '切换到浅色').click()
  const toggle = p.getByRole('switch', { name: '显示每日一句' })
  const settings = async () => {
    await button(p, '打开明信片册').click()
    await button(p, '换图方式').click()
    await toggle.waitFor()
  }
  await settings()
  await screenshot(p, 'line-settings')
  assert.equal(await toggle.getAttribute('aria-checked'), 'true')
  await toggle.click()
  await button(p, '关闭明信片册').click()
  await p.reload()
  await button(p, '打开明信片册').waitFor()
  assert.equal(await line.count(), 0)
  await settings()
  assert.equal(await toggle.getAttribute('aria-checked'), 'false')
  await toggle.press('Space')
  await button(p, '关闭明信片册').click()
  assert.equal(await line.innerText(), today)

  // A longer line must still wrap cleanly and remain tappable on the narrowest page.
  await p.clock.setFixedTime(new Date(2026, 11, 12, 10))
  await p.evaluate(() => window.__TAURI_INTERNALS__.invoke('open_notebook', { today:'2026-12-12' }))
  await p.reload()
  await line.filter({ hasText:'热水袋' }).waitFor()
  await capture(375, 720, 'compact')
  await capture(320, 568, 'wrapped')
  const touch = await p.context().newCDPSession(p)
  try {
    const box = await line.boundingBox()
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled:true })
    await touch.send('Input.dispatchTouchEvent', {
      type:'touchStart', touchPoints:[{ x:box.x + box.width / 2, y:box.y + box.height / 2 }],
    })
    await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
    await p.getByText('已复制这句话').waitFor()
    assert.equal(await p.evaluate(() => window.copied), '热水袋传来传去，最后停在猫肚子底下。')
  } finally {
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled:false })
    await touch.detach()
  }
}
