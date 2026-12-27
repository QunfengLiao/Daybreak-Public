import { describe, expect, it, vi } from 'vitest'
import {
  adjacent, canFlip, dueOn, focusIn, goalProgress, inMonth, isoWeek, lastDay, monthGrid,
  repeatDates, saveItem, validAt, weekEntries, weekKey, weekRange, weekTitle, type Schedule,
} from '../src/features/schedule/model'
import { createSchedule } from '../src/features/schedule/store'

const day = '2027-03-17'
const first = '2026-12-26'
const sample = (revision = 0): Schedule => ({
  year: 2027, pictures: false, revision, opening: null,
  entries: [
    { id: 'a', at: day, title: '复盘', note: '', completed: true, priority: false, goal: 'math' },
    { id: 'b', at: weekKey(day), title: '复盘', note: '', completed: false, priority: false, goal: 'math' },
    { id: 'c', at: 'inbox', title: '复盘', note: '', completed: false, priority: false },
  ],
  goals: [
    { id: 'wish', period: '2027', done: false, title: '考研', note: '', art: 1 },
    { id: 'math', period: '2027-03', done: false, title: '高数', note: '', art: 0, parent: 'wish', due: day },
  ],
})
const session = { label: '复盘', endedAt: new Date(day+'T20:10').getTime(), elapsedMs: 60_000 }

describe('planner calendar', () => {
  it('returns to the cover from the first partial week, month and year', () => {
    expect(adjacent('2026-12-27', first, 'week', -1)).toBe('')
    expect(adjacent('2026-12-31', first, 'month', -1)).toBe('')
    expect(adjacent('2026-12-31', first, 'year', -1)).toBe('')
    expect(adjacent('2026-12-28', first, 'week', -1)).toBe(first)
    expect(validAt(weekKey(first), first)).toBe(true)
    expect(validAt('2026-12-25', first)).toBe(false)
    expect(validAt('week:2026-12-20', first)).toBe(false)
    expect(validAt('week:2026-12-14', first)).toBe(false)
  })
  it('keeps ISO weeks together and labels both sides of New Year', () => {
    expect(weekKey('2027-01-02')).toBe('week:2026-12-28')
    expect(isoWeek('2027-01-02')).toBe(53)
    expect(isoWeek('2027-01-04')).toBe(1)
    expect(weekRange('2027-01-02')).toBe('2026年12月28日 – 2027年1月3日')
    expect(weekRange('2027-01-02', true)).toBe('2026.12.28 – 2027.01.03')
    expect(weekRange(day, true)).toBe('2027.03.15 – 03.21')
    expect(weekTitle('2027-01-01', '2027-01-06')).toBe('上周计划')
    expect(weekTitle('2027-01-05', '2027-01-02')).toBe('下周计划')
    expect(weekEntries(sample().entries, day).map(t => t.id)).toEqual(['a','b'])
  })
  it('clamps the 31st and leap days, and never flips beyond 2100', () => {
    expect(adjacent('2028-01-31', first, 'month', 1)).toBe('2028-02-29')
    expect(adjacent('2028-02-29', first, 'year', 1)).toBe('2029-02-28')
    expect(inMonth('2026-12', '2027-01-04', first)).toBe(first)
    expect(monthGrid('2028-02')).toContain('2028-02-29')
    expect(monthGrid('2027-05').length).toBe(42)
    for (const p of ['day','week','month','year'] as const) expect(canFlip(lastDay,p)).toBe(false)
  })
  it('previews exactly the dates saved into a repeat batch', () => {
    expect(repeatDates('2028-02-28','daily')).toHaveLength(7)
    expect(repeatDates('2028-02-28','daily')[1]).toBe('2028-02-29')
    expect(repeatDates('2026-12-27','weekly')).toEqual(['2026-12-27','2027-01-03','2027-01-10','2027-01-17'])
    expect(repeatDates('inbox','daily')).toEqual(['inbox'])
    expect(repeatDates('2100-12-19','weekly').every(at => validAt(at,first))).toBe(false)
    expect(saveItem('a','inbox',{ title: ' 初稿 ', note: ' 便签 ', category:'论文' },'paper',day)).toMatchObject({
      from: day, at: 'inbox', id: 'a', goal:'paper', text:{ title:'初稿', note:'便签', category:'论文' },
    })
  })
})

describe('planner progress', () => {
  it('counts time by source identity, and keeps unrelated and older sessions in history', () => {
    const data = sample()
    const sessions = [session, { ...session, planId:'a' }, { ...session, planId:'c' }, { ...session, planId:'deleted' }]
    expect(focusIn(sessions,day,day)).toBe(240000)
    expect(goalProgress(data,'math',sessions)).toMatchObject({ done:1, total:2, elapsed:60000 })
    expect(goalProgress(data,'wish',sessions)).toMatchObject({ done:0, total:1, elapsed:60000 })
    expect(dueOn(data.goals,day)).toHaveLength(1)
    data.goals[1].done = true
    expect(dueOn(data.goals,day)).toEqual([])
    expect(data.entries[1].completed).toBe(false)
    expect(goalProgress(data,'wish',sessions).done).toBe(1)
    expect(data.goals[0].done).toBe(false)
  })
})

describe('schedule snapshot guard', () => {
  it('ignores out-of-order reads, including one arriving after a write', async () => {
    let delayed!: (value: Schedule) => void
    const slow = new Promise<Schedule>(resolve => { delayed = resolve })
    const read = vi.fn().mockReturnValueOnce(slow).mockResolvedValueOnce(sample(2)).mockReturnValueOnce(slow)
    const store = createSchedule({ read, edit: async () => sample(3) })
    const old = store.load(2026,false)
    await store.load(2027,false)
    const other = store.load(2027,false)
    await store.save({kind:'undo'},2)
    delayed(sample(1))
    await Promise.all([other,old])
    expect(store.read().data?.revision).toBe(3)
  })
  it('blocks a double submit and requires a fresh snapshot after another window writes', async () => {
    const edit = vi.fn().mockRejectedValueOnce('stale').mockResolvedValueOnce(sample(5))
    const store = createSchedule({ read: async () => sample(4), edit })
    await store.load(2027,false)
    await Promise.all([store.save({kind:'undo'}),store.save({kind:'undo'})])
    expect(store.read().stale).toBe(true)
    expect(store.read().data?.revision).toBe(4)
    await store.save({kind:'undo'})
    expect(edit).toHaveBeenCalledTimes(1)
    await store.load(2027,false)
    expect((await store.save({kind:'undo'}))?.revision).toBe(5)
  })
})
