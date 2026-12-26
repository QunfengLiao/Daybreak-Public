import assert from 'node:assert/strict'
import { resolve } from 'node:path'

const papers = [
  ['纸上手帐', 'paper'], ['春日来信', 'petal'], ['海盐蓝调', 'coast'], ['紫藤手笺', 'lilac'],
  ['杂志原版', 'editorial'], ['瑞士海报', 'poster'], ['电影暗房', 'cinema'], ['松林夜读', 'forest'],
]

// Build a phone-shaped fixture entirely from Daybreak's bundled illustration.
// No filesystem photographs or existing application data enter the test.
async function sample(p, width = 480, height = 640) {
  const data = await p.evaluate(async ([w, h]) => {
    const img = new Image()
    img.src = './postcards/p24.webp'
    await img.decode()
    const frame = document.createElement('canvas')
    frame.width = w
    frame.height = h
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale
    frame.getContext('2d').drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih)
    return frame.toDataURL('image/png').split(',')[1]
  }, [width,height])
  return { name:'portrait.png',mimeType:'image/png',buffer:Buffer.from(data,'base64') }
}

async function photoChecks(p, button, screenshot) {
  const click = name => button(p, name).click()
  const studio = p.locator('[role=dialog].studio')
  const done = async name => { await click(name); await studio.waitFor({state:'hidden'}) }
  const clearNotice = () => p.locator('[data-sonner-toast]').first().waitFor({ state:'hidden' })
  const saved = () => p.evaluate(async () => {
    const { page, revision } = await window.__TAURI_INTERNALS__.invoke('get_page', {key:'appearance'})
    return { revision, skin:page?.skin, layout:page?.photo?.presentation, enabled:page?.photo?.enabled }
  })
  const gallery = () => p.evaluate(() => localStorage.getItem('daybreak.gallery.v1'))
  const main = p.locator('main > .page-contents:not([hidden])')
  const strip = main.locator('.picture-strip')
  const checkLayout = async (width, height, name, edit = false) => {
    await p.setViewportSize({width,height})
    await screenshot(p,name)
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflows')
    if (edit) {
      assert(await studio.evaluate(root => {
        const action = root.querySelector('.studio-bottom .key-primary').getBoundingClientRect()
        return root.scrollWidth <= root.clientWidth + 1 && action.bottom <= innerHeight && action.top > 0
      }), name + ' hides the apply button')
    } else {
      const size = await strip.evaluate(el => {
        const leaf = el.closest('.print-leaf').getBoundingClientRect()
        const figure = el.closest('figure').getBoundingClientRect()
        return { ratio:el.clientWidth / el.clientHeight, fits:figure.top >= leaf.top - 7 &&
          figure.bottom <= leaf.bottom + 7 && figure.right <= leaf.right + 5 && figure.left >= leaf.left - 5 }
      })
      assert(Math.abs(size.ratio - .75) < .012, name + ' cropped a portrait')
      assert(size.fits, name + ' clips the photo or its caption')
    }
  }
  const portrait = await sample(p)
  const setPhoto = file => p.locator('#skin-photo').setInputFiles(file)
  const storedCover = await p.locator('.mini-cover img').getAttribute('src')
  assert(storedCover?.startsWith('data:image/jpeg;'))
  const title = p.locator('#plan-title')
  await title.fill('写完读书会的开场白')
  await click('加便签')
  await p.locator('#plan-note').fill('从那张旅行照片讲起。')
  await p.locator('#plan-note').press('Control+Enter')
  await p.locator('.next .mark').click()
  await click('添加计划')
  await title.fill('去图书馆还书')
  await title.press('Control+Enter')
  await p.locator('.plan-rows li').filter({hasText:'去图书馆还书'}).waitFor()
  await click('下一张')
  const prior = await button(p,'打开明信片册').innerText()
  await click('打开明信片册')
  await click('固定这张')
  await click('关闭明信片册')
  await p.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('daybreak.gallery.v1'))
    return state?.mode === 'fixed' && Object.values(state.history).includes(state.fixed)
  })
  const previous = await gallery()
  const initial = await saved()
  await click('皮肤')
  await setPhoto(portrait)
  const personal = p.locator('[data-print-mode=personal]')
  await personal.waitFor({state:'attached'})
  await p.waitForFunction(() => document.documentElement.style.getPropertyValue('--photo-ratio') === '0.75')
  assert.equal(await button(p, '个人专属皮肤').getAttribute('aria-pressed'), 'true')
  assert.equal(await p.locator('.paper-photo').count(),0)
  await p.getByLabel('同步到手帐封面').check()
  await checkLayout(1060,800,'personal-editor',true)
  await checkLayout(390,820,'personal-editor-mobile',true)
  await checkLayout(320,568,'personal-editor-small',true)
  await p.setViewportSize({width:1060,height:800})
  await click('预览封面')
  await p.locator('.cover-stamp.linked').waitFor()
  await screenshot(p,'personal-cover-preview')
  await p.keyboard.press('Escape')
  await click('预览整页')
  await screenshot(p,'personal-preview')
  await p.setViewportSize({width:390,height:820})
  await screenshot(p,'personal-proof-mobile')
  const card = await personal.boundingBox()
  assert(card.y + card.height < (await studio.boundingBox()).y, 'Preview controls cover the portrait')
  await click('返回调整')
  assert.equal(await main.locator('.chapter:not([hidden])').first().evaluate(node => node.scrollTop),0)
  await p.setViewportSize({width:1060,height:800})
  await click('预览整页')
  assert.deepEqual(await saved(),initial)
  assert.equal(await gallery(),previous,'A preview modified history')
  await done('取消')
  assert.equal(await button(p,'打开明信片册').innerText(),prior)
  assert.equal(await gallery(),previous)
  assert(await p.locator('.mini-cover img').evaluate((img, old) => img.src === old, storedCover))
  await click('皮肤')
  await setPhoto(portrait)
  await p.getByLabel('同步到手帐封面').check()
  await done('应用皮肤')
  await p.waitForFunction(() => document.documentElement.style.getPropertyValue('--photo-ratio') === '0.75')
  assert.deepEqual((await saved()).layout, {mode:'personal',cover:true})
  await clearNotice()
  for (const [w,h,label] of [[1060,800,'personal-plan'],[1760,1020,'personal-wide'],[1250,510,'personal-short'],
    [768,890,'personal-tablet'],[390,820,'personal-mobile'],[320,568,'personal-small']]) await checkLayout(w,h,label)
  await p.setViewportSize({width:1060,height:800})
  await click('切换到深色')
  await screenshot(p,'personal-dark')
  await click('切换到浅色')
  await p.reload()
  await personal.waitFor()
  // An actual-size preview opened from a different section must leave that
  // section intact, including the editor and its selected date.
  await p.locator('[data-page=journal]').click()
  const diary = p.locator('#journal-text')
  await diary.waitFor()
  const diaryHistory = await gallery()
  const applied = await saved()
  await click('皮肤')
  await click('调整')
  await click('仅换明信片')
  await click('预览整页')
  await main.locator('[data-print-mode=postcard]').waitFor()
  assert.equal(await diary.isVisible(),false)
  await p.keyboard.press('Escape')
  await done('取消')
  await diary.waitFor()
  assert.equal(await p.locator('[data-page=journal]').getAttribute('aria-current'),'page')
  assert.deepEqual(await saved(),applied)
  assert.equal(await gallery(),diaryHistory)
  await p.locator('[data-page=plans]').click()
  await personal.waitFor()
  await click('皮肤')
  await click('停用')
  await done('应用皮肤')
  assert.equal(await button(p,'打开明信片册').innerText(),prior)
  assert(await p.locator('.mini-cover img').evaluate((img, old) => img.src === old, storedCover))
  await click('皮肤')
  await click('使用')
  await done('应用皮肤')
  await personal.waitFor()
  await click('封面')
  await p.locator('.cover-stamp.linked').waitFor()
  await clearNotice()
  await screenshot(p,'personal-cover')
  await click('取消封面同步')
  await p.locator('.cover-stamp.linked').waitFor({state:'hidden'})
  assert(await p.locator('.cover-image img').evaluate((img, old) => img.src === old, storedCover))
  await click('翻开手帐')
  await personal.waitFor()
  await click('皮肤')
  await click('调整')
  await click('仅换明信片')
  await p.locator('.crop-frame').press('ArrowDown')
  await done('应用皮肤')
  assert.equal(await p.locator('.paper-photo,.paper-imprint,html[data-personal]').count(),0)
  assert.equal(await strip.locator('.personal-print img').evaluate(el => el.style.objectPosition),'50% 47%')
  await clearNotice()
  await screenshot(p,'postcard-only')
  await click('皮肤')
  await click('调整')
  await click('照片背景')
  await p.getByRole('slider',{name:'背景浓度'}).press('ArrowRight')
  await done('应用皮肤')
  await p.locator('.paper-imprint').waitFor()
  assert.equal(await p.locator('.personal-print').count(),0)
  assert.equal(await button(p,'打开明信片册').innerText(),prior)
  await clearNotice()
  await screenshot(p,'background-only')
  await click('皮肤')
  await click('调整')
  const opacity = p.getByRole('slider',{name:'背景浓度'})
  await opacity.press('Home')
  await p.getByText('背景已隐藏').waitFor()
  await setPhoto(await sample(p,800,450))
  await p.waitForFunction(() => document.querySelector('.crop-frame img')?.naturalWidth === 800)
  assert.equal(await opacity.getAttribute('aria-valuenow'),'0','Replacing a photo revealed a hidden background')
  assert.equal(await p.locator('.paper-photo,.paper-imprint').count(),0)
  await click('个人专属皮肤')
  await p.waitForFunction(() => Number(document.documentElement.style.getPropertyValue('--photo-ratio')) > 1.7)
  await done('应用皮肤')
  await personal.waitFor()
  assert(Math.abs(await strip.evaluate(el => el.clientWidth / el.clientHeight) - 16/9) < .02)
  await screenshot(p,'personal-landscape')

  // Reopen the same SQLite row in the format produced before photo modes.
  await p.evaluate(async () => {
    const invoke = window.__TAURI_INTERNALS__.invoke
    const { page, revision } = await invoke('get_page', {key:'appearance'})
    delete page.photo.presentation
    Object.assign(page.photo, {opacity:16, x:37, y:42, zoom:1.25})
    await invoke('save_page', {revision, page})
  })
  await p.reload()
  await p.locator('.paper-photo img').waitFor()
  assert.equal(await p.locator('.paper-imprint,html[data-personal]').count(),0)
  assert.equal(await p.locator('.paper-photo img').evaluate(img => img.style.objectPosition),'37% 42%')
  assert.equal(await p.locator('.paper-photo').evaluate(node => node.style.opacity),'0.16')
  await click('皮肤')
  await click('调整')
  await click('移除照片')
  await done('应用皮肤')
  assert.equal(await p.locator('.paper-photo,.personal-print').count(),0)
  assert(await p.locator('.mini-cover img').evaluate((img, old) => img.src === old, storedCover))
}

export async function skinChecks({ runWindow, screenshot, button }) {
  await runWindow(async p => {
    await p.setViewportSize({width:1060, height:800})
    await p.emulateMedia({ colorScheme:'light', reducedMotion:'reduce' })
    await p.locator('#cover-photo').setInputFiles(resolve('public/postcards/p03.webp'))
    await button(p,'恢复插画').waitFor()
    await button(p, '翻开手帐').click()
    await photoChecks(p, button, screenshot)
    const studio = p.locator('[role=dialog].studio')
    const plate = p.locator('main > .page-contents .bookplate')
    const stamps = new Set()
    for (const [name, key] of papers) {
      await button(p, '皮肤').click()
      if (key === 'paper') await screenshot(p, 'skin-choices')
      await button(p, name).click()
      await button(p, '应用皮肤').click()
      await studio.waitFor({state:'hidden'})
      await plate.waitFor()
      assert.equal(await plate.getAttribute('data-print'), key)
      assert.equal(await plate.locator(':scope > *').count(), 1)
      if (key === 'editorial') {
        const day = await p.locator('main .week [aria-pressed=true]').getAttribute('aria-label')
        assert.equal(await plate.locator('time').getAttribute('datetime'), day)
        assert.equal(await plate.locator('.colophon span').innerText(), 'P. 01')
      } else {
        // Compare the geometry, independent of palette, SVG ids or gradients.
        const signature = await plate.evaluate(el => [...el.querySelectorAll('path')].map(n => n.getAttribute('d')).join('|'))
        assert(signature && !stamps.has(signature), 'Repeated illustration in ' + name)
        stamps.add(signature)
      }
      await screenshot(p, 'plate-' + key)
      await button(p,'年度手帐').click()
      const year = p.locator('.year-print .bookplate')
      await year.waitFor()
      assert.equal(await year.getAttribute('data-print'), key)
      if (key === 'editorial') {
        assert.equal(await year.locator('time').innerText(), await p.locator('.year-sheet h3 strong').innerText())
      }
      if (['forest','lilac','editorial'].includes(key)) await screenshot(p, 'year-' + key)
      await p.keyboard.press('Escape')
      await year.waitFor({state:'hidden'})
      if (['forest','coast','petal','lilac','editorial'].includes(key)) {
        await p.setViewportSize({width:1480, height:570})
        await button(p, key === 'forest' ? '切换到浅色' : '切换到深色').click()
        await screenshot(p, 'plate-short-' + key)
        await p.setViewportSize({width:1060, height:800})
      }
    }
  })
}
