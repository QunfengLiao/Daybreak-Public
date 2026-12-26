import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

// No OS dialogs or writes to a user's Pictures directory. Capture only the
// export command from the throwaway test notebook. The Rust round-trip check
// then decodes the actual WebView PNG and writes it into a temporary directory.
async function checkExport(p, button, dialog, screenshot, live) {
  const day = await p.locator('.week [aria-pressed=true]').first().getAttribute('aria-label')
  const rejected = await p.evaluate(async date => {
    try {
      await window.__TAURI_INTERNALS__.invoke('save_postcard', new Uint8Array([3, 1]), {
        headers: { 'x-daybreak-date': date, 'x-daybreak-picture': '1' },
      })
    } catch (error) { return String(error) }
  }, day)
  assert.equal(rejected, 'invalid_page')
  await p.evaluate(() => {
    const original = window.fetch
    const url = window.__TAURI_INTERNALS__.convertFileSrc('save_postcard', 'ipc')
    const responses = [false, 'stale', true, true]
    window.__pictures = []
    window.fetch = async (input, init) => {
      if (input !== url) return original(input, init)
      const out = await new Promise(resolve => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = reader.onabort = () => resolve(null)
        reader.readAsDataURL(new Blob([init.body], {type:'image/png'}))
      })
      window.__pictures.push({
        date:init.headers.get('x-daybreak-date'), number:init.headers.get('x-daybreak-picture'), out,
      })
      const value = responses.shift()
      return new Response(JSON.stringify(value), {headers:{
        'Content-Type':'application/json', 'Tauri-Response': typeof value === 'string' ? 'error' : 'ok',
      }})
    }
    window.__restorePictures = () => { window.fetch = original }
  })
  try {
    const save = button(dialog, '保存图片')
    // PNG encoding in a hidden WebView can be scheduled as idle work. Wait
    // for each export to reach IPC before checking the simulated response.
    const exportFrame = async count => {
      await save.click()
      await p.waitForFunction(n => window.__pictures.length === n, count, { timeout: 20000 })
    }
    await exportFrame(1)
    await save.waitFor()
    assert.equal(await dialog.getByRole('alert').count(), 0)
    await exportFrame(2)
    await dialog.getByText('同名图片已存在，请换个文件名。').waitFor()
    await exportFrame(3)
    await button(dialog, '已保存').waitFor()
    const data = await p.evaluate(() => window.__pictures)
    assert.equal(data.length, 3)
    const number = Number(await dialog.locator('.viewer-order b').innerText())
    assert(data.every(entry => entry.out && entry.date === day && Number(entry.number) === number && entry.out === data[0].out))
    const raw = Buffer.from(data[0].out.split(',')[1], 'base64')
    assert.equal(raw.toString('hex',0,8),'89504e470d0a1a0a')
    const dims = await dialog.locator('img').evaluate(img => [img.naturalWidth, img.naturalHeight])
    assert.deepEqual([raw.readUInt32BE(16), raw.readUInt32BE(20)], dims)
    // Even in magnified view, export the complete source, never a viewport crop.
    const samePixels = await dialog.locator('img').evaluate(async img => {
      const copy = new Image()
      copy.src = window.__pictures[0].out
      await copy.decode()
      const pixels = el => {
        const canvas = document.createElement('canvas')
        canvas.width = el.naturalWidth
        canvas.height = el.naturalHeight
        const c = canvas.getContext('2d')
        c.drawImage(el, 0, 0)
        return c.getImageData(0,0,canvas.width,canvas.height).data
      }
      const a = pixels(img), b = pixels(copy)
      return a.length === b.length && a.every((value,i) => value===b[i])
    })
    assert(samePixels)
    await writeFile(live ? 'test-results/photo-export.png' : 'test-results/postcard-export.png',raw)
    await screenshot(p, live ? 'picture-photo-saved' : 'picture-saved')
    await button(dialog,'预览下一张').click()
    await dialog.locator('img').evaluate(el => el.decode())
    await exportFrame(4)
    await button(dialog, '已保存').waitFor()
    const next = await p.evaluate(() => window.__pictures.at(-1))
    assert(next.out && next.out !== data[0].out && Number(next.number) === number + 1)
    await button(dialog,'预览上一张').click()
    await dialog.locator('img').evaluate(el => el.decode())
  } finally {
    await p.evaluate(() => window.__restorePictures())
  }
}

export async function pictureChecks({p, button, screenshot, live=false}) {
  const strip = p.locator('.picture-strip')
  const caption = button(p, '打开明信片册')
  const original = await caption.innerText()
  const stored = () => p.evaluate(() => localStorage.getItem('daybreak.gallery.v1'))
  const before = await stored()
  const viewer = p.getByRole('dialog', { name:'图片预览' })
  const action = name => button(viewer, name).click()
  const photo = viewer.locator('img')
  const shot = async name => {
    await photo.evaluate(el => el.decode())
    await p.mouse.move(2,2)
    await screenshot(p, name)
    assert(await viewer.evaluate(el => {
      const nodes = [el,...el.querySelectorAll('.viewer-bar,.viewer-foot,.viewer-stage')]
      return nodes.every(node => node.scrollWidth<=node.clientWidth+1 && node.scrollHeight<=node.clientHeight+1)
    }), name + ' controls clipped')
  }
  await strip.click()
  await photo.waitFor()
  assert.equal(await photo.getAttribute('alt'), original)
  await shot(live ? 'picture-photo' : 'picture-art')
  await p.keyboard.press('ArrowRight')
  await p.waitForFunction(title => document.querySelector('.picture-viewer img')?.alt !== title, original)
  await action('预览上一张')
  await photo.evaluate(el => el.decode())
  assert.equal(await photo.getAttribute('alt'), original)
  await viewer.locator('.viewer-viewport').hover()
  await p.mouse.wheel(88, 4)
  await p.waitForFunction(title => document.querySelector('.picture-viewer img')?.alt !== title, original)
  await p.keyboard.press('ArrowLeft')
  await photo.evaluate(el => el.decode())
  assert.equal(await photo.getAttribute('alt'), original)
  await action('放大两倍')
  const view = viewer.locator('.viewer-lens[data-zoomed]')
  await view.waitFor()
  const pos = await view.boundingBox()
  const x = pos.x+pos.width/2, y = pos.y+pos.height/2
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x+pos.width*.37,y+24,{steps:8})
  await p.mouse.up()
  await view.waitFor()
  assert(await photo.evaluate(el => parseFloat(el.style.getPropertyValue('--pan-x')) > 0 || parseFloat(el.style.getPropertyValue('--pan-y')) > 0))
  await checkExport(p, button, viewer, screenshot, live)
  assert.equal(await viewer.locator('[data-zoomed]').count(), 0)
  await p.setViewportSize({width:1760,height:970})
  await shot(live ? 'picture-photo-wide' : 'picture-art-wide')
  await p.setViewportSize({width:370,height:660})
  await shot(live ? 'picture-photo-mobile' : 'picture-art-mobile')
  const touch = await p.context().newCDPSession(p)
  try {
    await touch.send('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:2})
    const bounds = await viewer.locator('.viewer-lens').boundingBox()
    const finger = (type, fraction) => touch.send('Input.dispatchTouchEvent', {
      type, touchPoints: fraction ? [{x:Math.round(bounds.x + bounds.width * fraction),
        y:Math.round(bounds.y + bounds.height / 2)}] : [],
    })
    await finger('touchStart', .82)
    for (const f of [.7,.55,.35,.19]) await finger('touchMove', f)
    await finger('touchEnd')
    await p.waitForFunction(title => document.querySelector('.picture-viewer img')?.alt !== title, original)
    assert.equal(await viewer.locator('[data-zoomed]').count(), 0)
    await action('预览上一张')
    await photo.evaluate(el => el.decode())
    await finger('touchStart', .5)
    await finger('touchEnd')
    await view.waitFor()
    await action('适应窗口')
  } finally {
    await touch.send('Emulation.setTouchEmulationEnabled', {enabled:false})
    await touch.detach()
  }
  await p.setViewportSize({width:320,height:530})
  await shot(live ? 'picture-photo-small' : 'picture-art-small')
  await p.keyboard.press('Escape')
  await viewer.waitFor({state:'hidden'})
  // Radix restores focus after the viewer unmounts, in a separate task.
  await p.locator('.picture-strip:focus').waitFor()
  assert.equal(await caption.innerText(),original)
  assert.equal(await stored(),before)
  await p.setViewportSize({width:1060,height:800})
  await p.emulateMedia({ colorScheme:'dark', reducedMotion:'no-preference' })
  await strip.press('Enter')
  await shot(live ? 'picture-photo-dark' : 'picture-art-dark')
  await action('关闭图片预览')
  await viewer.waitFor({state:'hidden'})
  await p.emulateMedia({ colorScheme:'light', reducedMotion:'reduce' })
  await caption.click()
  const album = p.getByRole('dialog', { name: '明信片册' })
  await album.locator('.album-picture').click()
  await action('预览下一张')
  await p.keyboard.press('Escape')
  await viewer.waitFor({state:'hidden'})
  await album.waitFor()
  await album.locator('.album-picture:focus').waitFor()
  await button(p,'关闭明信片册').click()
  assert.equal(await caption.innerText(), original)
  assert.equal(await stored(),before)
  const rect = await strip.boundingBox()
  await p.mouse.move(rect.x+rect.width*.72,rect.y+rect.height/2)
  await p.mouse.down()
  await p.mouse.move(rect.x+rect.width*.26,rect.y+rect.height/2,{steps:9})
  await p.mouse.up()
  assert.equal(await viewer.count(),0,'A swipe must not open the viewer')
  const switched = await caption.innerText()
  assert.notEqual(switched,original)
  await strip.click()
  await viewer.waitFor()
  assert.equal(await photo.getAttribute('alt'),switched)
  await action('关闭图片预览')
  await viewer.waitFor({state:'hidden'})
  await caption.click()
  await button(album,'恢复当天安排').click()
  await button(album,'关闭明信片册').click()
  assert.equal(await caption.innerText(),original)
}
