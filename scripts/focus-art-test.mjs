import assert from 'node:assert/strict'
import { resolve } from 'node:path'

// Same desktop clock, eight different prints. Exercise the real skin dialog,
// not a manually changed data attribute. The host supplies a temporary notebook.
export async function focusArtChecks(p, button, screenshot, papers) {
  const click = label => button(p, label).click()
  const focus = () => p.locator('[data-page=focus]').click()
  const card = p.locator('.coastal-clock')
  const timer = card.getByRole('timer')
  const scene = () => card.getAttribute('data-scene')
  const boatX = () => card.locator('#fs-boat').evaluate(el => el.transform.baseVal[0].matrix.e)
  const finishDialog = async label => {
    await click(label)
    await p.locator('.studio').waitFor({state:'hidden'})
  }
  const setPaper = async title => {
    await click('皮肤')
    await click(title)
    await finishDialog('应用皮肤')
  }
  const mode = async night => {
    const current = await p.locator('html').getAttribute('data-theme')
    if ((current === 'dark') !== night) await click(night ? '切换到深色' : '切换到浅色')
  }
  const resize = async (width, height) => {
    await p.setViewportSize({width,height})
    // Wait until WebView2 finishes applying the responsive type and print sizes.
    await p.waitForFunction(() => !document.querySelector('.coastal-clock')
      .getAnimations({subtree:true}).some(animation => animation.playState === 'running' &&
        animation.effect.getComputedTiming().endTime < 500))
  }
  const fits = () => card.evaluate(el => {
    const box = el.getBoundingClientRect()
    const aspect = el.querySelector('.vessel').getScreenCTM()
    if (!aspect || Math.abs(aspect.a - aspect.d) > .002) return false
    const status = el.querySelector('.sky-time>span:last-child')
    if (status.getBoundingClientRect().bottom > el.querySelector('.horizon').getBoundingClientRect().top + 1) return false
    return [el.querySelector('[role=timer]'), status, el.querySelector('#fs-boat')].every(item => {
      const rect = item.getBoundingClientRect()
      return rect.width > 0 && rect.left >= box.left - 1 && rect.right <= box.right + 1 &&
        rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1
    }) && document.documentElement.scrollWidth <= innerWidth + 1
  })

  await p.emulateMedia({colorScheme:'light',reducedMotion:'reduce'})
  await p.setViewportSize({width:1060,height:800})
  await focus()
  await click('45 分')
  const geometry = new Set()
  for (const [title, key] of papers) {
    await setPaper(title)
    await mode(false)
    assert.equal(await scene(), key)
    const shape = await card.locator('.horizon').evaluate(svg =>
      [...svg.querySelectorAll('path')].map(path => path.getAttribute('d')).join('|'))
    assert(shape && !geometry.has(shape), 'Repeated focus landscape: ' + title)
    geometry.add(shape)
    const light = await card.evaluate(el => getComputedStyle(el).backgroundImage)
    assert(await fits(), title + ' clips the timer or the boat')
    assert.equal(await timer.textContent(), '45:00')
    assert.equal(await boatX(), 111)
    if (key === 'petal') await screenshot(p,'focus-spring')
    await mode(true)
    assert.notEqual(await card.evaluate(el => getComputedStyle(el).backgroundImage), light)
    if (key === 'forest') await screenshot(p,'focus-forest')
    await mode(false)
  }

  await setPaper('春日来信')
  await click('自定')
  await p.getByLabel('自定分钟').fill('180')
  for (const [width,height] of [[320,568],[390,820],[768,760],[1250,510],[1760,1020]]) {
    await resize(width, height)
    assert.equal(await timer.textContent(), '180:00')
    assert(await fits(), 'Focus print does not fit at ' + width)
    if (width === 320 || width === 1250) await screenshot(p, 'focus-narrow-' + width)
  }
  await p.setViewportSize({width:1060,height:800})
  await click('45 分')
  const start = Date.now()
  await p.clock.setFixedTime(new Date(start))
  await click('开始专注')
  await button(p, '暂停').waitFor()
  await p.clock.setFixedTime(new Date(start + 22.5 * 60_000))
  await p.waitForFunction(() => document.querySelector('#fs-boat').transform.baseVal[0].matrix.e > 480)
  assert.equal(await timer.textContent(), '22:30')
  const middle = await boatX()
  assert(Math.abs(middle - 488.5) < .1, 'Boat does not reflect elapsed time')
  assert.equal(await card.locator('.sail').evaluate(el => getComputedStyle(el).animationName), 'none')
  await screenshot(p,'focus-halfway')

  const popup = p.context().waitForEvent('page', { timeout:12000 })
  await click('打开专注小窗')
  const mini = await popup
  mini.setDefaultTimeout(7500)
  await mini.locator('.mini-clock .coastal-clock').waitFor()
  await mini.setViewportSize({width:328, height:114})
  await mini.emulateMedia({reducedMotion:'reduce'})
  await mini.clock.setFixedTime(new Date(start + 22.5 * 60_000))
  await mini.getByText('22:30',{exact:true}).waitFor()
  const matchesMain = async () => {
    const theme = await p.locator('html').getAttribute('data-theme')
    const skin = await p.locator('html').getAttribute('data-skin')
    const print = await scene()
    await mini.locator(`html[data-theme="${theme}"][data-skin="${skin}"] .coastal-clock[data-scene="${print}"]`).waitFor()
    assert.equal(await mini.locator('#fs-boat').evaluate(el => el.transform.baseVal[0].matrix.e), middle)
    assert.equal(await mini.getByRole('timer').innerText(), '22:30')
  }
  await matchesMain()
  assert.equal(await mini.locator('.sail').evaluate(el => getComputedStyle(el).animationName), 'none')
  await screenshot(mini,'focus-mini-spring')
  await mode(true)
  await matchesMain()
  for (const [width, height] of [[320,568], [390,820], [1250,510]]) {
    await resize(width, height)
    assert(await fits(), 'Running deadline reaches the illustration at ' + width)
    assert.equal(await boatX(), middle)
    await screenshot(p, 'focus-active-' + width)
  }
  await resize(1060, 800)
  await mode(false)
  await click('皮肤')
  await click('紫藤手笺')
  assert.equal(await scene(), 'lilac')
  await matchesMain()
  await finishDialog('取消')
  assert.equal(await scene(), 'petal')
  await matchesMain()

  // Only the two sampled colour channels reach the second webview.
  await click('皮肤')
  await p.locator('#skin-photo').setInputFiles(resolve('public/postcards/p24.webp'))
  await p.waitForFunction(() => document.documentElement.style.getPropertyValue('--photo-ratio') !== '')
  await matchesMain()
  const channels = await p.evaluate(() => ['--photo-hue', '--photo-chroma'].map(key => document.documentElement.style.getPropertyValue(key)))
  await mini.waitForFunction(([hue, chroma]) => {
    const root = document.documentElement
    return root.hasAttribute('data-personal') && root.style.getPropertyValue('--photo-hue') === hue &&
      root.style.getPropertyValue('--photo-chroma') === chroma
  },channels)
  assert.equal(await mini.locator('img,image').count(), 0)
  await finishDialog('取消')
  await matchesMain()
  assert.equal(await mini.locator('html[data-personal]').count(), 0)
  await setPaper('海盐蓝调')
  assert.equal(await scene(), 'coast')
  await matchesMain()
  assert.equal(await boatX(), middle)
  assert.equal(await timer.textContent(), '22:30')

  await p.emulateMedia({reducedMotion:'no-preference'})
  await mini.emulateMedia({reducedMotion:'no-preference'})
  await click('暂停')
  await card.locator('.horizon.still').waitFor()
  await setPaper('松林夜读')
  await mode(true)
  await p.clock.setFixedTime(new Date(start + 26 * 60_000))
  assert.equal(await boatX(), middle)
  assert.equal(await card.locator('.sail').evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
  await screenshot(p, 'focus-paused-forest')
  await mini.clock.setFixedTime(new Date(start + 26 * 60_000))
  await mini.locator('.horizon.still').waitFor()
  await matchesMain()
  assert.equal(await mini.locator('.sail').evaluate(el => getComputedStyle(el).animationPlayState), 'paused')
  await screenshot(mini, 'focus-mini-paused-forest')
  const closed = mini.waitForEvent('close')
  await button(mini,'收起小窗').click()
  await closed
  await p.reload()
  await p.locator('[data-page=focus]').waitFor()
  await focus()
  await button(p,'继续').waitFor()
  assert.equal(await scene(), 'forest')
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark')
  assert.equal(await timer.textContent(),'22:30')
  assert.equal(await boatX(), middle)
  await click('继续')
  await button(p,'暂停').waitFor()
  await card.locator('.horizon:not(.still)').waitFor()
  await click('结束并记录')
  await button(p,'开始专注').waitFor()
  assert.equal(await boatX(), 111)
}
