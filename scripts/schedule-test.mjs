import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const today = '2027-03-17'
const monday = '2027-03-15'
const pool = 'week:' + monday
const atNoon = new Date(today + 'T12:00:00').getTime()
const invoke = (page, command, args) =>
  page.evaluate(([name, input]) => window.__TAURI_INTERNALS__.invoke(name, input), [command, args])
const read = page => invoke(page, 'get_schedule', { year: 2027, pictures: true })
const find = (page, title) => read(page).then(data => data.entries.filter(t => t.title === title))

async function setup(page) {
  await page.clock.setFixedTime(new Date(atNoon))
  await invoke(page, 'open_notebook', { today: '2027-03-01' })
  const wish = randomUUID(), math = randomUUID(), paper = randomUUID()
  const first = randomUUID(), review = randomUUID()
  const add = (title, at, goal, id = randomUUID(), note = '') => ({
    kind: 'save', id, at, goal, text: { title, note },
  })
  const seeded = [
    add('整理极限错题', pool, math), add('修改论文第三章', pool, paper), add('去花市挑一束花', pool),
    add('复习数列极限', monday, math, first), add('精读英语真题两篇', '2027-03-16', undefined, review),
    add('做完极限练习的前 20 题', today, math, undefined, '从昨天圈出的第 7 题开始。'),
    add('去图书馆还书', today), add('整理本周课堂笔记', today),
    add('和导师讨论论文提纲', '2027-03-18', paper), add('带妈妈去吃晚餐', '2027-03-20'),
    add('修自行车', 'inbox'), add('选一盏台灯', 'inbox'), add('整理相册', 'inbox'),
    add('完成第一套模拟卷', '2027-03-26', math), add('读完这一章', '2027-03-05'),
  ]
  let { revision } = await read(page)
  for (const change of [
    { kind: 'opening', opening: { year: 2027, art: 9, motto: '沿着自己喜欢的方向，慢慢走。' } },
    { kind: 'goal', goal: { id: wish, period: '2027', title: '考上理想的研究生', art: 1, done: false } },
    { kind: 'goal', goal: { id: randomUUID(), period: '2027', title: '去看一次海边的日出', art: 11, done: false } },
    { kind: 'goal', goal: { id: math, period: '2027-03', title: '完成高数一轮复习', due: '2027-03-28', parent: wish, done: false } },
    { kind: 'goal', goal: { id: paper, period: '2027-03', title: '写出论文第三章初稿', done: false } },
    { kind: 'tasks', edits: seeded },
    { kind: 'tasks', edits: [first, review].map((id, i) => ({ kind: 'check', id, from: seeded[3+i].at, done: true })) },
  ]) {
    const view = await invoke(page, 'edit_schedule', { year: 2027, pictures: true, revision, change })
    revision = view.revision
  }
  await invoke(page, 'save_page', {revision: 0, page: {
    kind: 'focus', minutes: 25, active: null, sound: false, records: [
      { label: '精读英语真题两篇', planId: review, endedAt: atNoon - 86400000, elapsedMs: 80 * 60000 },
      { label: '复习数列极限', planId: first, endedAt: atNoon - 172800000, elapsedMs: 50 * 60000 },
    ],
  }})
  await invoke(page, 'save_page', {revision: 0, page: {
    kind: 'life', events: [{ id: randomUUID(), title: '妈妈生日', date: '', mode: 'birthday',
      repeat: {calendar:'solar', year:1980, month:3, day:20, leap:false}, remind: 0 }],
  }})
  return { math, wish }
}

// The next period must stay under the pointer even while the year photo loads.
async function periodSwitching(p, range) {
  const bar = p.locator('main.paper > .page-contents .periods')
  const buttons = bar.locator('.segment')
  const bounds = () => buttons.evaluateAll(items => items.map(item => {
    const { x, y, width, height } = item.getBoundingClientRect()
    return [x, y, width, height]
  }))
  for (const [width, height] of [[1440,900], [1060,800], [821,530], [480,844], [390,844], [320,640]]) {
    await p.setViewportSize({width,height})
    await p.locator('.day-plans').waitFor()
    await p.evaluate(() => document.fonts.ready)
    const initial = await bounds()
    assert.equal(initial.length, 4)
    assert(initial.every(([, , w, h]) => w >= 40 && h >= 30), 'Period targets too small at ' + width)
    const icons = await bar.locator('svg').evaluateAll(items => items.map(icon => {
      const box = icon.getBoundingClientRect(), button = icon.parentElement.getBoundingClientRect()
      return [icon.dataset.period, box.width >= 16 && box.left >= button.left && box.right < button.right]
    }))
    assert.deepEqual(icons, ['day','week','month','year'].map(value => [value,true]))
    for (const scope of ['周','月','年','日']) {
      await range(p,scope)
      assert.deepEqual(await bounds(),initial,scope + ' moved the period selector at ' + width)
      if (scope === '年') {
        await p.locator('button.annual-picture').waitFor()
        assert.deepEqual(await bounds(),initial,'The year photo moved the selector at ' + width)
      }
    }
  }
  const moving = () => bar.evaluate(root => root.getAnimations({subtree:true}).length)
  assert.equal(await moving(),0,'Reduced motion should switch immediately')
  await p.emulateMedia({reducedMotion:'no-preference'})
  // Inspect each replay during the click, before a slow host can finish the animation.
  const played = await bar.evaluate(root => {
    const keys = root.querySelectorAll('button')
    return [3,3,2,1,0].map(i => {
      keys[i].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))
      const icons = [...root.querySelectorAll('svg')].filter(svg => svg.getAnimations({subtree:true}).length)
      return icons.map(svg => svg.dataset.period)
    })
  })
  assert.deepEqual(played,[['year'],['year'],['month'],['week'],['day']])
  await buttons.first().focus()
  for (const scope of ['周','月','年','日']) {
    await p.keyboard.press('ArrowRight')
    await bar.locator('.segment:focus').filter({hasText:scope}).waitFor()
    await p.keyboard.press('Enter')
    await bar.locator('.segment[data-state=on]:focus').filter({hasText:scope}).waitFor()
    assert.equal(await moving(),0,'Keyboard selection should be immediate')
  }
  await p.emulateMedia({reducedMotion:'reduce'})
}

async function layouts(p, {range, choose, screenshot, click}) {
  const problems = []
  await p.emulateMedia({colorScheme:'light',reducedMotion:'reduce'})
  await p.mouse.move(0,0)
  await periodSwitching(p,range)
  async function check(name,width,height) {
    await p.setViewportSize({width,height})
    const issues = await p.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const root = document.querySelector('main.paper > .page-contents .chapter:not([hidden])')
      root.scrollTop = 0
      const spans = [...root.querySelectorAll('.date-line button, .plan-heading button,.plan-foot button')]
      const edge = root.getBoundingClientRect().right
      const initial = spans.filter(el => el.getBoundingClientRect().right > edge + 2)
        .map(el => 'Overflow during resize: '+el.innerText)
      await Promise.allSettled(root.getAnimations({subtree:true}).filter(anim =>
        anim.effect?.getComputedTiming().endTime < 500).map(anim => anim.finished))
      const boxes = [root,...root.querySelectorAll('.date-line, .period-bar, .range-paging, .period-title, .range-right, .week-tiles, .seven-days, .goal-list, .month-agenda, .planner-calendar, .week-selector')]
      const result = boxes.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
        .map(el => el.className + ' exceeds width by ' + (el.scrollWidth-el.clientWidth))
      if (root.scrollWidth > root.clientWidth + 2) {
        const right = root.getBoundingClientRect().right
        const overflow = [...root.querySelectorAll('*')].filter(el =>
          el.getBoundingClientRect().right > right + 1 && !el.closest('svg'))
        result.push(...overflow.slice(0, 8).map(el => el.tagName+'.'+el.className+'.'+el.parentElement.className+' ['+el.textContent+'] at '+Math.floor(el.getBoundingClientRect().right)))
      }
      const stamp = root.querySelector('.period-stamp')?.getBoundingClientRect()
      for (const element of root.querySelectorAll('.period-bar button,.range-paging button,.range-right button,.day-arrange,.year-months button')) {
        const box = element.getBoundingClientRect()
        if (!box.width) continue
        if (box.left < 0 || box.right > innerWidth + 1) result.push(element.className+' outside page')
        if (stamp && box.right > stamp.left && box.bottom > stamp.top + 3 && box.left < stamp.right && box.top < stamp.bottom)
          result.push(element.className + ' covered by stamp')
      }
      return [...initial,...result]
    })
    if (issues.length) {
      problems.push([name,width,height,...issues])
      if (name==='day') {
        await p.locator('main.paper > .page-contents .chapter:not([hidden])').evaluate(el => { el.scrollTop = el.scrollHeight })
        await screenshot(p,'schedule-footer-'+width)
      }
    }
    if (width===390 && name!=='week') await screenshot(p,'schedule-'+name+'-mobile')
    if (width===821 || width===320) await screenshot(p,'schedule-'+name+'-'+width)
    if (width===1760 && name==='week') await screenshot(p,'schedule-wide')
  }
  for (const [scope,name] of [['日','day'],['周','week'],['月','month'],['年','year']]) {
    if (scope!=='日') await range(p,scope)
    if (name==='year') await p.locator('button.annual-picture').waitFor()
    for (const [w,h] of [[320,640],[390,844],[768,750],[821,530],[950,620],[1060,720],[1760,1040]]) {
      await check(name,w,h)
    }
  }
  await p.setViewportSize({width:1280,height:800})
  await click(p,'切换到深色')
  for (const [scope,name] of [['年','year'],['月','month'],['周','week']]) {
    if (scope!=='年') await range(p,scope)
    await screenshot(p,'schedule-'+name+'-night')
  }
  await click(p,'切换到浅色')
  for (const [label,name] of [['七格周历','grid'],['单日展开','detail']]) {
    await choose(p,'周版式',label)
    for (const [w,h] of [[320,640],[390,844],[821,530],[1060,660]]) await check(name,w,h)
  }
  await choose(p,'周版式','双页手帐')
  await p.setViewportSize({width:1060,height:690})
  await range(p,'日')
  await p.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'})
  assert.deepEqual(problems,[])
}

export async function scheduleChecks({runWindow, button, choose, screenshot: capture, visit}) {
  const screenshot = async (p,name) => {
    await p.mouse.move(1,1)
    await capture(p,name)
  }
  const range = (p,name) => p.locator('main.paper > .page-contents .periods .segment').filter({hasText:name}).click()
  const resize = (p,width,height) => p.setViewportSize({width,height})
  const modal = p => p.locator('.schedule-dialog')
  const click = (p,name) => button(p,name).click()
  const close = p => click(p,'关闭日程面板')
  const checked = (p,name) => p.getByRole('checkbox',{ name, exact:true })
  async function placed(p,title,at) {
    await p.waitForFunction(async ([title, at]) => {
      const data = await window.__TAURI_INTERNALS__.invoke('get_schedule', {year:2027,pictures:false})
      const items = data.entries.filter(t => t.title === title)
      return items.length === 1 && items[0].at === at
    }, [title,at])
    return (await find(p,title))[0]
  }
  const ready = async p => {
    await p.clock.setFixedTime(new Date(atNoon))
    await p.reload()
    await p.locator('.day-plans').waitFor()
    await p.locator('main.paper:not(.closed) > .page-contents .day-plans .pool-toggle:enabled').waitFor()
  }
  await runWindow(async p => {
    await click(p,'翻开手帐')
    await p.locator('main.paper:not(.closed) > .page-contents .day-plans .pool-toggle:enabled').waitFor()
    await range(p,'周')
    await p.locator('.week-slot').first().waitFor()
    await screenshot(p,'schedule-first-week')
    assert(await p.locator('.prelude').count() <= 1)
    await click(p,'翻回封面')
    await click(p,'翻开手帐')
    await p.locator('main.paper:not(.closed) > .page-contents .week-pool').waitFor()
    await setup(p)
    await ready(p)
    await layouts(p,{range,choose,screenshot,click})
    await resize(p,1280,800)
    await screenshot(p,'schedule-day')
    await range(p,'周')
    await p.locator('.week-slot').first().waitFor()
    await screenshot(p,'schedule-week')
    await resize(p,390,844)
    await screenshot(p,'schedule-week-mobile')
    await resize(p,1280,800)
    await choose(p,'周版式','七格周历')
    await screenshot(p,'schedule-grid')
    await choose(p,'周版式','单日展开')
    await screenshot(p,'schedule-detail')
    await choose(p,'周版式','双页手帐')
    await range(p,'月')
    await screenshot(p,'schedule-month')
    await resize(p,390,844)
    await p.locator('.planner-calendar [data-date="2027-03-20"]').click()
    await modal(p).getByText('妈妈生日').waitFor()
    await checked(modal(p),'带妈妈去吃晚餐').waitFor()
    await screenshot(p,'schedule-selected-mobile')
    await close(p)
    await resize(p,1280,800)
    await p.locator('.planner-calendar [data-date="'+today+'"]').click()
    await p.locator('.month-agenda').getByText('去图书馆还书').waitFor()
    await range(p,'年')
    await p.locator('.annual-picture img').waitFor()
    await screenshot(p,'schedule-year')
    await range(p,'周')
    const grip = button(p,'移动 · 整理极限错题')
    const target = p.locator('[data-receive="'+today+'"]')
    await grip.dragTo(target,{steps:12})
    await target.locator('.task-copy').filter({hasText:'整理极限错题'}).waitFor()
    const assigned = await find(p,'整理极限错题')
    assert.equal(assigned.length,1)
    assert.equal(assigned[0].at,today)
    await click(p,'添加计划')
    await modal(p).waitFor()
    await screenshot(p,'schedule-task')
    await close(p)
    const moved = assigned[0]
    await target.locator('.task-copy').filter({hasText:moved.title}).dragTo(p.locator('[data-receive="2027-03-19"]'))
    assert.equal((await placed(p,moved.title,'2027-03-19')).id,moved.id)
    await click(p,'撤销')
    assert.equal((await placed(p,moved.title,today)).goal,moved.goal)
    await target.locator('.remaining').click()
    assert.equal(await modal(p).locator('.schedule-item').count(),4)
    await click(p,'打开日计划')
    if (await p.locator('.more-tasks[aria-expanded=false]').count()) await p.locator('.more-tasks').click()
    const task = p.locator('li').filter({has:checked(p,moved.title)})
    await task.locator('.mark').click()
    await task.locator('.mark[aria-pressed=true]').waitFor()
    await click(p,'开始专注')
    await button(p,'暂停').waitFor()
    await p.clock.setFixedTime(new Date(atNoon + 15 * 60000))
    await click(p,'结束并记录')
    await button(p,'开始专注').waitFor()
    const history = (await invoke(p,'get_page',{key:'focus'})).page.records
    const recorded = history.filter(r=>r.planId===moved.id)
    assert.equal(recorded.length,1)
    assert.equal(recorded[0].elapsedMs,15*60000)
    assert.equal((await placed(p,moved.title,today)).completed,false)
    await visit(p,'plans')
    await range(p,'月')
    await click(p,'查看目标 · 完成高数一轮复习')
    await modal(p).getByText('累计专注 1 小时 5 分钟').waitFor()
    await modal(p).getByText('计划已完成 1 / 4').waitFor()
    await screenshot(p,'schedule-goal')
    await checked(modal(p),moved.title).click()
    await modal(p).getByText('计划已完成 2 / 4').waitFor()
    await click(modal(p),'撤销')
    await modal(p).getByText('计划已完成 1 / 4').waitFor()
    await close(p)
    await range(p,'周')
    await click(p,'移到下周')
    await modal(p).getByRole('checkbox',{name:/修改论文第三章/}).click()
    await screenshot(p,'schedule-review')
    await click(p,'移到下周 · 1')
    await p.locator('[data-receive="week:2027-03-22"]').waitFor()
    await placed(p,'修改论文第三章','week:2027-03-22')
    await placed(p,'去花市挑一束花',pool)
    await click(p,'上一周')
    await p.locator('main.paper > .page-contents [data-receive="'+pool+'"]').waitFor()
    await click(p,'待安排')
    await click(modal(p),'添加计划')
    await p.getByLabel('计划名称',{exact:true}).fill('雨天读书')
    await p.keyboard.press('Enter')
    await placed(p,'雨天读书','inbox')
    await click(p,'安排 · 雨天读书')
    await resize(p,390,844)
    await click(modal(p),'下一周')
    await button(modal(p),'安排到3月24日').waitFor()
    await click(modal(p),'上一周')
    await screenshot(p,'schedule-arrange-mobile')
    await click(p,'安排到3月19日')
    await placed(p,'雨天读书','2027-03-19')
    await p.keyboard.press('Escape')
    await modal(p).waitFor({state:'hidden'})
    await resize(p,1280,800)
    await range(p,'日')
    await visit(p,'journal')
    await visit(p,'plans')
  })
  await runWindow(async p => {
    await ready(p)
    assert.equal((await find(p,'整理极限错题'))[0].at,today)
    await range(p,'年')
    await p.getByText('沿着自己喜欢的方向，慢慢走。',{exact:true}).waitFor()
    await click(p,'更换年度照片')
    await p.getByLabel('年度寄语',{exact:true}).fill('和家人一起，多去看看海。')
    await p.getByLabel('选择本机照片',{exact:true}).setInputFiles('public/postcards/p10.webp')
    await p.locator('.art-proof[src^="data:image/jpeg"]').waitFor()
    await screenshot(p,'schedule-opening')
    await click(p,'写在扉页')
    await p.locator('.annual-picture img[src^="data:"]').waitFor()
    await click(p,'添加心愿')
    await p.getByLabel('心愿名称',{exact:true}).fill('学会小提琴')
    await p.locator('.art-strip button').nth(2).click()
    await click(p,'记下心愿')
    await click(p,'查看心愿 · 学会小提琴')
    await click(modal(p),'添加月目标')
    await p.getByLabel('目标名称',{exact:true}).fill('拉完第一首练习曲')
    await p.locator('#goal-date').fill('2027-03-30')
    await p.getByLabel('完成标准',{exact:true}).fill('不看谱完整拉一遍')
    await screenshot(p,'schedule-write-goal')
    await click(p,'记下目标')
    await click(modal(p),'拉完第一首练习曲')
    await click(modal(p),'关联已有计划')
    await p.getByLabel('查找已有记录').fill('音乐不存在')
    await modal(p).getByText('没有找到计划，可以返回新建。').waitFor()
    await p.getByLabel('查找已有记录').fill('雨天读书')
    await p.locator('.choose-existing button').click()
    await click(p,'确认关联')
    await modal(p).getByText('计划已完成 0 / 1').waitFor()
    await click(p,'回到月计划')
    const due = p.locator('.planner-calendar button[data-date="2027-03-30"]')
    await due.locator('.lucide-flag').waitFor()
    await due.click()
    await p.locator('.month-event').filter({hasText:'拉完第一首练习曲'}).waitFor()
    await checked(p,'目标 · 拉完第一首练习曲').click()
    await click(modal(p),'确认达成')
    await due.locator('.lucide-flag').waitFor({state:'hidden'})
    assert.equal((await placed(p,'雨天读书','2027-03-19')).completed,false)
    await click(p,'查看目标 · 拉完第一首练习曲')
    await click(p,'编辑目标')
    await click(p,'删除')
    await click(p,'确认删除')
    await modal(p).waitFor({state:'hidden'})
    assert(!(await placed(p,'雨天读书','2027-03-19')).goal)
    await click(p,'撤销')
    await button(p,'查看目标 · 拉完第一首练习曲').waitFor()
    assert((await placed(p,'雨天读书','2027-03-19')).goal)
    await click(p,'添加计划')
    await p.getByLabel('计划名称',{exact:true}).fill('慢练十分钟')
    await choose(p,'重复安排','每周同一天，共 4 次')
    await p.locator('.repeat-preview').filter({hasText:'4月20日'}).waitFor()
    await click(p,'记下计划')
    await modal(p).waitFor({state:'hidden'})
    assert.deepEqual((await find(p,'慢练十分钟')).map(t=>t.at).sort(),
      ['2027-03-30','2027-04-06','2027-04-13','2027-04-20'])
    await click(p,'编辑 · 慢练十分钟')
    await click(p,'拆分')
    await p.getByLabel('拆分内容',{exact:true}).fill('慢练前段\n慢练尾声')
    await click(p,'确认拆分')
    await placed(p,'慢练前段','2027-03-30')
    await placed(p,'慢练尾声','2027-03-30')
    assert.equal((await find(p,'慢练十分钟')).length,3)
    await range(p,'日')
    await checked(p,'慢练前段').waitFor()
  })
  await runWindow(async p => {
    await ready(p)
    const data = await read(p)
    assert(data.opening.picture.startsWith('data:image/jpeg'))
    assert.equal(data.opening.motto,'和家人一起，多去看看海。')
    const violin = data.goals.find(g=>g.title==='学会小提琴')
    const music = data.goals.find(g=>g.title==='拉完第一首练习曲')
    assert.equal(violin.art,15)
    assert.equal(music.parent,violin.id)
    assert.equal(music.note,'不看谱完整拉一遍')
    assert.equal(music.done,true)
    assert.equal(data.entries.find(t=>t.title==='雨天读书').goal,music.id)
    // A competing native writer can change the same row while its editor is open.
    const item = data.entries.find(t=>t.title==='整理极限错题')
    await click(p,'安排与目标 · '+item.title)
    const name = p.getByLabel('计划名称',{exact:true})
    await name.fill('整理错题第二遍')
    await invoke(p,'edit_schedule',{year:2027, pictures:false, revision:data.revision, change:{
      kind:'tasks', edits:[{
        kind:'save', id:item.id, from:item.at, at:item.at, text:{title:'另一窗口的笔记',note:'已整理'}, goal:item.goal,
      }],
    }})
    await click(p,'保存修改')
    await click(modal(p),'重新读取')
    await modal(p).getByText(/最新内容 · 另一窗口的笔记/).waitFor()
    assert.equal(await name.inputValue(),'整理错题第二遍')
    assert(await button(p,'保存修改').isDisabled())
    await screenshot(p,'schedule-conflict')
    await click(p,'另存为新计划')
    await click(p,'记下计划')
    await modal(p).waitFor({state:'hidden'})
    assert.equal((await placed(p,'另一窗口的笔记',today)).id,item.id)
    assert.notEqual((await placed(p,'整理错题第二遍',today)).id,item.id)
    await range(p,'周')
    const idle = await read(p)
    const grip=button(p,'移动 · 去花市挑一束花')
    await grip.dragTo(p.locator('.period-title h1'),{steps:10})
    assert.equal((await read(p)).revision,idle.revision)
    assert.equal(await modal(p).count(),0)
    const box=await grip.boundingBox()
    await p.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await p.mouse.down()
    await p.mouse.move(box.x+125,box.y+48,{steps:8})
    await p.locator('.schedule-float').waitFor()
    await p.keyboard.press('Escape')
    await p.mouse.up()
    await p.locator('.schedule-float').waitFor({state:'hidden'})
    assert.equal((await read(p)).revision,idle.revision)
    assert.equal(await modal(p).count(),0)
    await button(p,'安排 · 去花市挑一束花').focus()
    await p.keyboard.press('Enter')
    await button(p,'安排到3月21日').focus()
    await p.keyboard.press('Enter')
    await placed(p,'去花市挑一束花','2027-03-21')
    await modal(p).waitFor({state:'hidden'})
    await click(p,'待安排')
    await click(p,'安排 · 修自行车')
    await click(modal(p),'打开月历')
    await p.locator('.month-picker .picker-grid button[aria-label^="2027-03-28"]').click()
    await click(modal(p),'确认安排')
    await placed(p,'修自行车','2027-03-28')
    await click(modal(p),'撤销')
    await placed(p,'修自行车','inbox')
    await close(p)
    await range(p,'年')
    const page = p.locator('main.paper:not(.closed) > .page-contents .chapter:not([hidden])')
    await page.locator('.year-motto').filter({hasText:data.opening.motto}).waitFor()
    await click(p,'下一年')
    await page.locator('.period-title h1').filter({hasText:'2028'}).waitFor()
    await page.locator('.year-motto').filter({hasText:'写一句给今年自己的话'}).waitFor()
    await click(p,'上一年')
    await page.locator('.year-motto').filter({hasText:data.opening.motto}).waitFor()
    await click(p,'2027年4月 · 0 个目标')
    const selected = day => page.locator('.planner-calendar [data-date="'+day+'"][aria-pressed=true]').waitFor()
    await selected('2027-04-17')
    await click(p,'上个月')
    await selected(today)
    await range(p,'年')
    await click(p,'2027年12月 · 0 个目标')
    await selected('2027-12-17')
    await page.locator('.planner-calendar [data-date="2027-12-30"]').click()
    await selected('2027-12-30')
    await range(p,'周')
    await page.locator('[data-receive="2028-01-02"]').waitFor()
    await p.locator('.paper-toast').last().waitFor({state:'hidden'})
    for (const width of [320,390,821,1280]) {
      await resize(p,width,720)
      await screenshot(p,'schedule-newyear-'+width)
      const safe = await page.evaluate(el => {
        const date = el.querySelector('.range-paging .month time').getBoundingClientRect()
        const today = el.querySelector('.to-present').getBoundingClientRect()
        const stamp = el.querySelector('.period-stamp').getBoundingClientRect()
        return el.scrollWidth <= el.clientWidth+2 && date.height < 30 &&
          (today.right <= stamp.left || today.bottom <= stamp.top+3)
      })
      assert(safe,'Cross-year week does not fit at '+width)
    }
    await click(page,'今天')
    await page.locator('[data-receive="'+today+'"]').waitFor()
  })
}
