import assert from 'node:assert/strict'

// Use the isolated desktop harness. All titles, occasions and times here are fictitious.
export async function managementChecks({ runWindow, button, screenshot, visit }) {
  const today = new Date(2026, 11, 26, 20, 30)
  const reset = async p => {
    await p.emulateMedia({ colorScheme: 'light', reducedMotion:'reduce' })
    await p.clock.setFixedTime(today)
  }
  const read = (p, key) => p.evaluate(async key =>
    (await window.__TAURI_INTERNALS__.invoke('get_page', { key })).page, key)
  const fits = async p => {
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const spills = await p.locator('.life-page, .life-heading, .memory-entry, .event-name, .subject-menu, .subject-options, .subject-manager').evaluateAll(els =>
      els.filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => [e.className, e.scrollWidth, e.clientWidth]))
    assert.deepEqual(spills, [])
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const featured = async (p, title, selected) => {
    await p.locator('.life-main h1').filter({ hasText: selected ? '重要日子' : '离今天最近' }).waitFor()
    await p.locator('.memory-feature strong').filter({hasText:title}).waitFor()
    assert.equal(await p.locator('.important-mark[aria-pressed=true]').count(), selected ? 1 : 0)
    const life = await read(p, 'life')
    assert.equal(life.important, selected ? life.events.find(e => e.title === title).id : undefined)
  }
  await runWindow(async p => {
    await reset(p)
    await button(p, '翻开手帐').click()
    await p.evaluate(async () => {
      const invoke = window.__TAURI_INTERNALS__.invoke
      const events = [
        {id:crypto.randomUUID(), title:'去看海', mode:'until', date:'2026-12-28', remind:3},
        {id:crypto.randomUUID(), title:'在一起的日子', mode:'together', date:'2023-09-16', remind:7},
        {id:crypto.randomUUID(), title:'妈妈的生日', mode:'birthday', date:'', repeat:{calendar:'solar',year:1992,month:2,day:5,leap:false}, remind:7},
        {id:crypto.randomUUID(), title:'毕业典礼', mode:'annual', date:'2027-06-18', remind:14},
      ]
      await invoke('save_page',{ revision:0, page:{kind:'life', events} })
    })
    await p.reload()
    await p.locator('#plan-title').waitFor()
    await visit(p,'life')
    const action = name => button(p, name).click()
    await featured(p,'去看海',false)
    await action('设为重要日 · 在一起的日子')
    await featured(p,'在一起的日子',true)
    await action('设为重要日 · 毕业典礼')
    await featured(p,'毕业典礼',true)
    await action('撤销')
    await featured(p,'在一起的日子',true)
    await action('编辑妈妈的生日')
    await action('设为重要日')
    await p.getByText(/保存后将替换/).waitFor()
    await screenshot(p, 'manage-replace')
    await action('取消')
    await featured(p,'在一起的日子',true)
    await action('取消重要日 · 在一起的日子')
    await featured(p,'去看海',false)
    await action('编辑在一起的日子')
    await action('设为重要日')
    await action('保存日子')
    await featured(p,'在一起的日子',true)
    assert.equal((await read(p,'life')).events.find(e => e.title === '妈妈的生日').remind, 7)
  })
  await runWindow(async p => {
    await reset(p)
    await visit(p,'life')
    const action = name => button(p, name).click()
    await featured(p,'在一起的日子',true)
    await p.setViewportSize({width:1190,height:825})
    await fits(p)
    await screenshot(p,'manage-life')
    await action('切换到深色')
    await screenshot(p,'manage-life-dark')
    await action('切换到浅色')
    await p.setViewportSize({width:390,height:810})
    await fits(p)
    await screenshot(p,'manage-life-phone')
    await p.setViewportSize({width:320,height:620})
    await fits(p)
    await action('编辑在一起的日子')
    await action('删除')
    await action('确认删除')
    await featured(p,'去看海',false)
    assert.equal((await read(p,'life')).events.length,3)
    await fits(p)
  })
}
