// Exercise the delivered single file in a clean, offline browser. No notebook or Tauri process.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

const target = pathToFileURL(resolve('artifacts/controls/index.html')).href
const folder = resolve('artifacts/controls-shots')
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CONTROLS_BROWSER || (process.platform === 'win32' ? 'msedge' : 'chrome') })
const errors = []
const button = (p, name) => p.getByRole('button', { name, exact: true })
const named = (p, name) => p.locator('[aria-label="' + name + '"]')
const shot = name => resolve(folder, name + '.png')

async function open(width, height, options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, offline: true, colorScheme: 'light', ...options })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('External request ' + r.url()) })
  page.setDefaultTimeout(5000)
  await page.goto(target)
  await page.locator('.book').waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert(await page.evaluate(() => ['Notebook Serif','Notebook Sans'].every(f =>
    Array.from(document.fonts).some(font => font.family.includes(f) && font.status === 'loaded'))))
  return page
}

async function settle(page) {
  await page.mouse.move(1, 1)
  await page.evaluate(async () => {
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    await Promise.allSettled(document.getAnimations().filter(a =>
      a.effect?.getComputedTiming().endTime < 650).map(a => a.finished))
  })
}

async function snapshot(p, name, selector) {
  await settle(p)
  if (!selector) return p.screenshot({ path: shot(name), fullPage: !name.startsWith('drawer-') })
  const { x, y, width, height } = await p.locator(selector).boundingBox()
  const pad = 12
  const top = selector === '.preferences' ? 4 : pad
  await p.screenshot({ path: shot(name), scale:'device', clip:{
    x:x-pad, y:y-top, width:width+2*pad, height:height+top+pad,
  } })
}

async function geometry(p) {
  const failures = await p.evaluate(() => {
    const bad = []
    if (document.documentElement.scrollWidth > innerWidth) bad.push('window')
    for (const el of document.querySelectorAll('button, .section-head, .setting, .action-row, .layer-row, [role=dialog], [role=listbox], [data-sonner-toast]')) {
      if (!el.getClientRects().length) continue
      const r = el.getBoundingClientRect()
      if (r.x < -1 || r.right > innerWidth+1 || el.scrollWidth > el.clientWidth+1) bad.push(el.outerHTML.slice(0, 112))
      if (el.matches('[role=dialog],[role=listbox]') && (r.top < -1 || r.bottom > innerHeight+1)) bad.push('layer clips')
    }
    return bad
  })
  assert.deepEqual(failures, [], 'Overflow at ' + p.viewportSize().width + ': ' + JSON.stringify(failures))
}

async function esc(p, trigger) {
  await p.keyboard.press('Escape')
  await trigger.and(p.locator(':focus')).waitFor()
  await p.locator('[role=listbox],[role=dialog]').waitFor({ state:'hidden' })
}

async function gallery() {
  const p = await open(1260, 820, { deviceScaleFactor: 2 })
  for (const theme of ['light','dark']) {
    await named(p, theme === 'light' ? '浅色' : '深色').click()
    for (const [name, key] of [['默认','live'],['悬停','hover'],['按下','press'],['聚焦','focus'],['禁用','disabled']]) {
      await named(p, name).click()
      assert.equal(await p.locator('.book').getAttribute('data-preview'), key)
      await snapshot(p, theme + '-' + key, '.book')
      if (key !== 'live') await snapshot(p, theme + '-actions-' + key, '.actions')
      await geometry(p)
      if (key === 'disabled') assert.equal(await p.locator('.book :is(button,textarea,input):enabled').count(), 0)
    }
    await named(p, '默认').click()
    await snapshot(p, theme + '-desktop')
    for (const group of ['actions','writing','preferences','feedback']) await snapshot(p,theme + '-' + group, '.' + group)
    for (const [control, key, selector] of [
      ['字体','fonts','.popover'], ['专注时长','times','.menu'], ['手帐年份','years','.menu'],
      ['对话框','dialog','.slip'], ['侧页抽屉','sheet','.sheet'],
    ]) {
      const trigger = namedOrText(p, control)
      await trigger.click()
      await p.locator(selector).waitFor()
      await snapshot(p, theme + '-' + key, selector)
      await geometry(p)
      await esc(p, trigger)
    }
    await button(p,'轻提示').click()
    await p.locator('[data-sonner-toast]').waitFor()
    await p.waitForTimeout(430) // Sonner's native entrance transition
    const messageBox = await p.locator('[data-sonner-toast]').boundingBox()
    const footer = await p.locator('footer').boundingBox()
    assert(messageBox.y + messageBox.height <= footer.y, 'Toast obscures the footer')
    await snapshot(p, theme + '-toast', '[data-sonner-toast]')
    await geometry(p)
    await p.locator('[data-sonner-toast]').waitFor({state:'hidden'})
  }
  await p.close()
}

function namedOrText(p, control) {
  return ['对话框', '侧页抽屉'].includes(control) ? button(p,control) : named(p,control)
}

async function interactions() {
  const p = await open(1060, 760)
  const plan = p.locator('#plan')
  await plan.fill('')
  await button(p, '保存').click()
  assert.equal(await p.getByRole('alert').innerText(),'请先写下计划名称')
  await plan.fill('临时')
  await plan.dispatchEvent('keydown',{key:'Enter', isComposing:true})
  assert.equal(await p.locator('[data-sonner-toast]').count(), 0)
  await plan.fill('重新读一遍手稿')
  await plan.press('Enter')
  await p.locator('[data-sonner-toast]').waitFor()
  await plan.fill('未完成的草稿')
  await button(p,'取消').click()
  assert.equal(await plan.inputValue(), '重新读一遍手稿')
  await named(p, '字体').click()
  await p.getByText('晨光 · 黑体').click()
  assert.equal(await p.locator('.form').getAttribute('data-font'),'sans')
  const trigger = named(p, '专注时长')
  await trigger.press('Enter')
  await p.getByRole('option', { name: '25 分钟' }).and(p.locator(':focus')).waitFor()
  await p.keyboard.press('ArrowDown')
  await p.getByRole('option', { name: '45 分钟' }).and(p.locator(':focus')).waitFor()
  await p.keyboard.press('Enter')
  await p.getByRole('listbox').waitFor({state:'hidden'})
  assert.match(await trigger.innerText(), /45 分钟/)
  await button(p,'开始专注').click()
  await p.getByRole('timer').waitFor()
  assert.match(await p.getByRole('timer').innerText(), /45:00|44:59/)
  await button(p,'暂停').click()
  const paused = await p.getByRole('timer').innerText()
  await p.waitForTimeout(1050)
  assert.equal(await p.getByRole('timer').innerText(), paused)
  await button(p,'继续').click()
  await button(p,'结束').click()
  await trigger.waitFor()
  await named(p,'收藏计划').click()
  assert.equal(await named(p,'收藏计划').getAttribute('aria-pressed'), 'true')
  await named(p,'手帐年份').click()
  await p.getByRole('option', { name:'2027 年' }).click()
  await named(p,'农历').click()
  await named(p,'静默').click()
  await p.getByRole('switch').press('Space')
  assert.equal(await p.getByRole('switch').getAttribute('aria-checked'),'false')
  await button(p,'侧页抽屉').click()
  const text = await p.getByRole('dialog').innerText()
  for(const s of ['2027 年','重新读一遍手稿','农历','静默','关闭','45 分钟']) assert(text.includes(s), s)
  await esc(p,button(p,'侧页抽屉'))
  await button(p,'对话框').click()
  await button(p,'还原').click()
  await p.getByRole('dialog').waitFor({state:'hidden'})
  assert.equal(await plan.inputValue(), '去海边看一次日出')
  assert.equal(await p.getByRole('switch').getAttribute('aria-checked'),'true')
  await p.close()
}

async function layouts() {
  for (const [width, height] of [[320,640],[390,820],[768,920],[821,768],[1060,530],[1060,800],[1760,1040]]) {
    const touch = width <= 768
    const p = await open(width, height, { reducedMotion:'reduce', hasTouch: touch, isMobile: touch })
    await snapshot(p, 'window-' + width + 'x' + height)
    await geometry(p)
    if (width === 1060 && height === 800) {
      await named(p,'深色').click()
      await snapshot(p, 'night-1060')
    }
    if (touch) {
      await named(p, '深色').tap()
      await snapshot(p, 'night-' + width)
      assert.equal(await p.locator('.left').evaluate(el => getComputedStyle(el).boxShadow), 'none')
      await p.getByRole('switch').tap()
      assert.equal(await p.getByRole('switch').getAttribute('aria-checked'), 'false')
      await button(p, '侧页抽屉').tap()
      await p.getByRole('dialog').waitFor()
      await snapshot(p,'drawer-' + width)
      await geometry(p)
      await button(p, '关闭').tap()
      await p.getByRole('dialog').waitFor({ state: 'hidden' })
    }
    await named(p,'手帐年份').click()
    await p.getByRole('listbox').waitFor()
    await settle(p)
    await geometry(p)
    await esc(p,named(p,'手帐年份'))
    await p.locator('#plan').fill('第六章 · A long heading'.repeat(4))
    await p.locator('#note').fill('测试笔记和一段正文。'.repeat(18))
    await settle(p)
    await geometry(p)
    await p.close()
  }
}

try {
  await gallery()
  await interactions()
  await layouts()
  assert.deepEqual(errors, [])
  console.log('OK · offline controls, keyboard, touch, 2×, light/dark and reduced motion')
} finally { await browser.close() }
