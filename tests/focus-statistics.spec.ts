import { describe, expect, it } from 'vitest'
import {
  categoryInk, categoryNames, editGoal, goalProgress, goalsFor, indexSessions, minute, movePeriod,
  periodDays, summarize, unassigned, validCategory, weeklyHint,
} from '../src/features/focus/statistics'
import { finish, type Focus, type WeeklyGoal } from '../src/features/focus/timer'
import { isWritten } from '../src/features/plans/drafts'

const today = '2026-12-26'
const monday = '2026-12-21'
const next = '2026-12-28'
const entry = (category: string | undefined, minutes: number, at = '12:30', day = today) => ({
  category, label: '复习', elapsedMs: minutes * minute, endedAt: new Date(day + 'T' + at).getTime(),
})
const empty: Focus = { kind: 'focus', records: [], active: null, minutes: 45, sound: false }

describe('focus by subject', () => {
  it('combines sessions, orders newest first and compares actual time to the entire day', () => {
    const records = [entry('英语', 30, '09:30'), entry('数学', 45, '14:45'), entry('英语', 50, '19:50'), entry('其他', 5, '12:00', monday)]
    const index = indexSessions(records)
    expect(index.get(today)?.items).toEqual([records[2], records[1], records[0]])
    const summary = summarize(index, [today])
    expect(summary.ms).toBe(125 * minute)
    expect(summary.count).toBe(3)
    expect(summary.parts.map(p => [p.name, p.percent])).toEqual([['英语', 64], ['数学', 36]])
    expect(summarize(index, periodDays(today, 'week')).ms).toBe(130 * minute)
    expect(summarize(index, periodDays(today, 'month')).ms).toBe(130 * minute)
    expect(records[0].elapsedMs).toBe(30 * minute)
  })
  it('retains unclassified seconds, keeps tiny segments, and does not invent data', () => {
    const index = indexSessions([entry(undefined, .15), entry('数学', .15), entry('英语', .15)])
    expect(summarize(index, [monday])).toEqual({ ms: 0, count: 0, parts: [], totals: new Map(), counts: new Map() })
    const summary = summarize(index, [today])
    expect(summary.totals.get(unassigned)).toBe(9000)
    expect(summary.parts.reduce((n, p) => n + p.percent, 0)).toBe(100)
    const small = summarize(indexSessions([entry('英语', 60), entry(undefined, .001)]), [today])
    expect(small.parts[1].share).toBeGreaterThan(0)
    expect(summarize(indexSessions([entry(undefined, 1)]), [today]).parts[0].percent).toBe(100)
  })
  it('freezes the selected category and buckets sleeping timers on the local deadline', () => {
    const end = new Date(today + 'T00:01').getTime()
    const data = finish({ ...empty, active: {
      label: '线性代数', category: '数学', resumedAt: end - 45 * minute, remainingMs: 45 * minute,
    } }, end + 26 * 60 * minute)
    expect(data.records[0]).toMatchObject({ endedAt: end, elapsedMs: 45 * minute, category: '数学' })
    expect([...indexSessions(data.records).keys()]).toEqual([today])
    expect(finish(data, end + 2)).toBe(data)
  })
  it('handles arbitrary category names, stable ink and category-only draft edits', () => {
    expect(validCategory('线性代数')).toBe(true)
    for (const name of [' 未分类', '总专注', '', '全部', '未分类', '课'.repeat(21), '课\n题']) expect(validCategory(name)).toBe(false)
    const names = categoryNames({ ...empty, records: [entry('写作', 50)], categories: ['写作', '物理'] })
    expect(names.filter(n => n === '写作')).toHaveLength(1)
    expect(categoryInk('写作', ['写作'])).toBe(categoryInk('写作', ['写作', '物理']))
    const original = { title: '阅读', note: '', category: '英语' }
    expect(isWritten({ ...original, original, id: '1', existing: true })).toBe(false)
    expect(isWritten({ ...original, original, id: '1', existing: true, category: undefined })).toBe(true)
  })
})

describe('calendar navigation and effective weekly targets', () => {
  it('handles leap months, Mondays and year changes without overflowing a short month', () => {
    expect(periodDays('2028-02-13', 'month')).toHaveLength(29)
    expect(periodDays('2027-02-13', 'month')).toHaveLength(28)
    expect(movePeriod('2026-03-31', 'month', -1)).toBe('2026-02-01')
    expect(movePeriod('2026-12-31', 'month', 1)).toBe('2027-01-01')
    expect(movePeriod('2026-12-31', 'week', 1)).toBe('2027-01-07')
    expect(periodDays('2027-01-02', 'week')[0]).toBe(next)
  })
  it('supports a total and individual targets, replacement and cancellation without changing past weeks', () => {
    const goal = { week: monday, category: '英语', minutes: 60 }
    let history: WeeklyGoal[] = editGoal([], goal)
    history = editGoal(history, { week: monday, minutes: 180 })
    history = editGoal(history, { ...goal, week: next, minutes: 120 })
    history = editGoal(history, { ...goal, week: next, minutes: 90 })
    expect(history).toHaveLength(3)
    expect(goalsFor(history, '2026-12-20')).toHaveLength(0)
    expect(goalsFor(history, today).map(g => g.minutes)).toEqual([180, 60])
    expect(goalsFor(history, '2027-01-03').map(g => g.minutes)).toEqual([180, 90])
    history = editGoal(history, { ...goal, week: next, minutes: 0 })
    expect(goalsFor(history, '2027-01-11')).toEqual([{ week: monday, minutes: 180 }])
    expect(goalsFor(history, today)).toHaveLength(2)
    expect(editGoal(history, { ...goal, week: next })).toHaveLength(2)
    expect(editGoal([goal], { ...goal, minutes: 0 })).toEqual([])
  })
  it('never claims a target before the last millisecond and never overfills it', () => {
    expect(goalProgress(minute - 1, 1)).toEqual({ left: 1, percent: 99, reached: false })
    expect(goalProgress(minute, 1)).toEqual({ left: 0, percent: 100, reached: true })
    expect(goalProgress(minute * 3, 1)).toEqual({ left: 0, percent: 100, reached: true })
  })
  it('shows the selected subject first, then the total, without double-counting goals', () => {
    const index = indexSessions([entry('英语', 80), entry('数学', 45), entry('数学', 60, '12:00', '2026-12-27')])
    const subjects = [{ week: monday, category: '数学', minutes: 75 }, { week: monday, category: '英语', minutes: 60 }]
    const goals = [...subjects, { week: monday, minutes: 180 }]
    expect(weeklyHint(index, undefined, today)).toBeUndefined()
    expect(weeklyHint(index, goals, today, '数学')).toMatchObject({ kind: 'time', left: 30 * minute, percent: 60 })
    expect(weeklyHint(index, goals, today, '语文')).toMatchObject({ kind: 'time', left: 55 * minute })
    expect(weeklyHint(index, subjects, today)).toEqual({ kind: 'count', done: 1, count: 2, percent: 50 })
    expect(weeklyHint(index, subjects, next, '英语')).toMatchObject({ left: 60 * minute, percent: 0 })
  })
})
