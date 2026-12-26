import { dayKey, localDate, shift, weekOf } from '../plans/calendar'
import type { Focus, Session, WeeklyGoal } from './timer'

export const subjects = ['英语', '数学', '政治', '专业课', '阅读', '工作', '运动']
export const unassigned = '未分类'
export const totalGoal = '总专注'
export const minute = 60_000
export type Period = 'day' | 'week' | 'month'

export function validCategory(name: string) {
  return name.trim() === name && !['', '全部', unassigned, totalGoal].includes(name)
    && [...name].length <= 20 && !/\p{Cc}/u.test(name)
}

export function categoryNames(data: Focus) {
  // Retain names from imports even when the destination's own focus catalogue won.
  const names = new Set([...subjects, ...(data.categories ?? [])])
  for (const goal of data.goals ?? []) if (goal.category) names.add(goal.category)
  for (const item of data.records) if (item.category) names.add(item.category)
  if (data.active?.category) names.add(data.active.category)
  return [...names]
}

// The order of categories in the chart changes with time spent. Their colours
// are tied to the catalogue instead, so a subject keeps its ink across periods.
export function categoryInk(name: string | undefined, custom: string[] = []) {
  if (!name || name === unassigned) return 'var(--subject-none)'
  const builtin = subjects.indexOf(name)
  if (builtin !== -1) return 'var(--subject-' + builtin + ')'
  const i = custom.indexOf(name)
  const hue = (i < 0 ? [...name].reduce((v, s) => (v * 31 + s.codePointAt(0)!) % 360, 0) : (i * 137 + 216) % 360)
  return 'hsl(' + hue + ' var(--subject-tone))'
}

export interface FocusDay {
  day: string
  ms: number
  totals: Map<string, number>
  items: Session[]
}

export function indexSessions(records: Session[]) {
  const days = new Map<string, FocusDay>()
  for (const item of records) {
    const day = dayKey(new Date(item.endedAt))
    let group = days.get(day)
    if (!group) {
      group = { day, ms: 0, items: [], totals: new Map() }
      days.set(day, group)
    }
    group.ms += item.elapsedMs
    group.items.push(item)
    const name = item.category ?? unassigned
    group.totals.set(name, (group.totals.get(name) ?? 0) + item.elapsedMs)
  }
  for (const d of days.values()) d.items.sort((a, b) => b.endedAt - a.endedAt)
  return new Map([...days].sort(([a], [b]) => b.localeCompare(a)))
}

export function periodDays(day: string, period: Period) {
  if (period === 'day') return [day]
  if (period === 'week') return weekOf(day)
  const last = localDate(day)
  last.setMonth(last.getMonth() + 1, 0)
  return Array.from({ length: last.getDate() }, (_, i) => shift(day.slice(0, 8) + '01', i))
}

export function movePeriod(day: string, period: Period, direction: -1 | 1) {
  if (period !== 'month') return shift(day, direction * (period === 'week' ? 7 : 1))
  const date = localDate(day)
  date.setMonth(date.getMonth() + direction, 1)
  return dayKey(date)
}

export function summarize(index: Map<string, FocusDay>, days: string[]) {
  const totals = new Map<string, number>()
  const counts = new Map<string, number>()
  let ms = 0
  let count = 0
  for (const key of days) {
    const day = index.get(key)
    if (!day) continue
    ms += day.ms
    count += day.items.length
    for (const item of day.items) {
      const name = item.category ?? unassigned
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    for (const [name, value] of day.totals) totals.set(name, (totals.get(name) ?? 0) + value)
  }
  // Use actual milliseconds for angles. Allocate spare percentage points by
  // largest remainder so the legend adds up to 100, including sub-minute work.
  const parts = [...totals].sort((a, b) => b[1] - a[1]).map(([name, value]) => {
    const share = 100 * value / ms
    const percent = Math.floor(share)
    return { name, ms: value, share, percent, remainder: share - percent }
  })
  const spare = 100 - parts.reduce((n, p) => n + p.percent, 0)
  for (const p of [...parts].sort((a, b) => b.remainder - a.remainder).slice(0, spare)) p.percent++
  return { ms, count, counts, parts, totals }
}

export function goalsFor(goals: WeeklyGoal[] = [], day: string) {
  const monday = weekOf(day)[0]
  const latest = new Map<string | undefined, WeeklyGoal>()
  for (const goal of goals) {
    const current = latest.get(goal.category)
    if (goal.week <= monday && (!current || current.week < goal.week)) latest.set(goal.category, goal)
  }
  return [...latest.values()].filter(goal => goal.minutes > 0)
    .sort((a, b) => Number(!!a.category) - Number(!!b.category))
}

export function editGoal(goals: WeeklyGoal[], replacement: WeeklyGoal) {
  const { week, category, minutes } = replacement
  const rest = goals.filter(g => g.week !== week || g.category !== category)
  const before = goalsFor(rest, week).find(g => g.category === category)
  return (before?.minutes ?? 0) === minutes ? rest : [...rest, replacement]
}

export function goalProgress(ms: number, minutes: number) {
  const target = minutes * minute
  const left = Math.max(0, target - ms)
  return { left, percent: Math.min(100, Math.floor(ms * 100 / target)), reached: left === 0 }
}

export function weeklyHint(index: Map<string, FocusDay>, history: WeeklyGoal[] | undefined, today: string, subject?: string) {
  const goals = goalsFor(history, today)
  if (!goals.length) return
  const days = weekOf(today).filter(day => day <= today).map(day => index.get(day))
  const progress = (goal: WeeklyGoal) => {
    const ms = days.reduce((sum, day) => sum + ((goal.category ? day?.totals.get(goal.category) : day?.ms) ?? 0), 0)
    return goalProgress(ms, goal.minutes)
  }
  const goal = goals.find(g => g.category === subject) ?? goals.find(g => !g.category)
    ?? (!subject && goals.length === 1 ? goals[0] : undefined)
  if (goal) return { kind: 'time' as const, category: goal.category, ...progress(goal) }
  // Targets can overlap. When there is no relevant time target, report
  // completed goals rather than adding up unrelated durations.
  const done = goals.filter(g => progress(g).reached).length
  return { kind: 'count' as const, done, count: goals.length, percent: Math.floor(100 * done / goals.length) }
}
