import { dayKey, localDate, shift, weekOf } from '../plans/calendar'
import type { Plan, PlanText } from '../plans/model'
import type { Session } from '../focus/timer'
import { pad, validDay } from '../life/dates'

export type Period = 'day' | 'week' | 'month' | 'year'
export type Layout = 'spread' | 'grid' | 'detail'
export const layouts = { spread: '双页手帐', grid: '七格周历', detail: '单日展开' }
export const lastDay = '2100-12-31'
export const inbox = 'inbox'
export const weekKey = (day: string) => 'week:' + weekOf(day)[0]
export const isWeek = (at: string) => at.startsWith('week:')
export const dated = (at: string) => at !== inbox && !isWeek(at)
export const weekday = (day: string) => '周' + '日一二三四五六'[localDate(day).getDay()]
export const md = (date: string) => Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日'
export const yearOf = (day: string) => Number(day.slice(0, 4))
export const scopeLabel = { day: '日', week: '周', month: '月', year: '年' }

export type Entry = Plan & { at: string }
export type Art = { art: number; picture?: string }
export type Goal = Art & {
  id: string
  period: string
  title: string
  note: string
  done: boolean
  parent?: string | null
  due?: string | null
}
export type Opening = Art & { year: number; motto: string }
export type Schedule = {
  revision: number
  year: number
  pictures: boolean
  goals: Goal[]
  entries: Entry[]
  opening: Opening | null
}

export type Edit =
  | { kind: 'save'; id: string; from?: string; at: string; text: PlanText; goal?: string }
  | { kind: 'check'; id: string; from: string; done: boolean }
  | { kind: 'remove'; id: string; from: string }
  | { kind: 'move'; id: string; from: string; at: string }
export type Change =
  | { kind: 'tasks'; edits: Edit[] }
  | { kind: 'goal'; goal: Goal }
  | { kind: 'removeGoal'; id: string }
  | { kind: 'opening'; opening: Opening }
  | { kind: 'undo' }

export type Sheet =
  | { kind: 'inbox' }
  | { kind: 'review' }
  | { kind: 'agenda'; day: string }
  | { kind: 'opening' }
  | { kind: 'task'; at: string; item?: Entry; goal?: string }
  | { kind: 'arrange'; item: Entry }
  | { kind: 'goal'; id: string; confirm?: boolean }
  | { kind: 'writeGoal'; period: string; id?: string; parent?: string }
  | { kind: 'link'; id: string }

export type Repeat = 'once' | 'daily' | 'weekly'
export const repeats = { once: '仅这一天', daily: '连续 7 天', weekly: '每周同一天，共 4 次' }
export function repeatDates(day: string, repeat: Repeat) {
  if (!dated(day) || repeat === 'once') return [day]
  return Array.from({ length: repeat === 'daily' ? 7 : 4 }, (_, i) => shift(day, repeat === 'daily' ? i : i * 7))
}

export function monthEnd(month: string) {
  const date = localDate(month + '-01')
  date.setMonth(date.getMonth() + 1, 0)
  return dayKey(date)
}
export const clamp = (date: string, first: string) => date < first ? first : date > lastDay ? lastDay : date
export function inMonth(month: string, day: string, first: string) {
  const target = month + '-' + day.slice(-2)
  const end = monthEnd(month)
  return clamp(target > end ? end : target, first)
}
export function adjacent(day: string, first: string, period: Period, dir: number) {
  const anchor = period === 'week' ? weekOf(day)[0] :
    period === 'month' ? day.slice(0, 7) + '-01' : period === 'year' ? day.slice(0, 4) + '-01-01' : day
  if (dir < 0 && anchor <= first) return ''
  if (period === 'day' || period === 'week') return clamp(shift(day, period === 'week' ? dir * 7 : dir), first)
  const target = localDate(day)
  target.setDate(1)
  target.setMonth(target.getMonth() + (period === 'year' ? 12 : 1) * dir)
  return inMonth(dayKey(target).slice(0, 7), day, first)
}
export function canFlip(day: string, period: Period) {
  return period === 'week' ? weekOf(day)[6] < lastDay
    : period === 'month' ? day.slice(0, 7) < '2100-12'
    : period === 'year' ? yearOf(day) < 2100 : day < lastDay
}
export function monthGrid(day: string) {
  const month = day.slice(0, 7)
  const start = weekOf(month + '-01')[0]
  const end = weekOf(monthEnd(month))[6]
  const result: string[] = []
  for (let key = start; key <= end; key = shift(key, 1)) result.push(key)
  return result
}

export function isoWeek(day: string) {
  const thursday = weekOf(day)[3]
  const start = weekOf(thursday.slice(0, 4) + '-01-04')[3]
  return 1 + Math.round((Date.parse(thursday) - Date.parse(start)) / 604_800_000)
}

export function weekRange(day: string, compact = false) {
  const [start, , , , , , end] = weekOf(day)
  const otherYear = start.slice(0, 4) !== end.slice(0, 4)
  if (compact) {
    const until = otherYear ? end : end.slice(5)
    return start.replaceAll('-', '.') + ' – ' + until.replaceAll('-', '.')
  }
  const right = start.slice(0, 7) === end.slice(0, 7) ? Number(end.slice(8)) + '日' : md(end)
  return yearOf(start) + '年' + md(start) + ' – ' + (otherYear ? yearOf(end) + '年' : '') + right
}

export function weekTitle(day: string, today: string) {
  const monday = weekOf(day)[0]
  const current = weekOf(today)[0]
  return monday === current ? '本周计划' : monday === shift(current, 7) ? '下周计划'
    : monday === shift(current, -7) ? '上周计划' : '一周计划'
}

export function atLabel(at: string, today: string) {
  if (at === inbox) return '待安排'
  if (isWeek(at)) return at === weekKey(today) ? '本周 · 未定日期' : weekRange(at.slice(5)) + ' · 未定日期'
  return (yearOf(at) === yearOf(today) ? '' : yearOf(at) + '年') + md(at) + ' ' + (at === today ? '今天' : weekday(at))
}

export function validAt(at: string, first: string) {
  if (at === inbox) return true
  if (isWeek(at)) {
    const monday = at.slice(5)
    return validDay(monday) && weekOf(monday)[0] === monday && shift(monday, 6) >= first && monday <= lastDay
  }
  return validDay(at) && at >= first && at <= lastDay
}

export function weekEntries(entries: Entry[], day: string) {
  const dates = new Set([...weekOf(day), weekKey(day)])
  return entries.filter(e => dates.has(e.at))
}
export function dueOn(goals: Goal[], day: string) {
  return goals.filter(g => !g.done && g.due === day)
}

export function goalProgress(data: Schedule, id: string, sessions: Session[]) {
  const children = data.goals.filter(g => g.parent === id)
  const childIds = new Set([id, ...children.map(c => c.id)])
  const items = data.entries.filter(t => t.goal && childIds.has(t.goal))
  const ids = new Set(items.map(t => t.id))
  const elapsed = sessions.reduce((ms, s) => ms + (s.planId && ids.has(s.planId) ? s.elapsedMs : 0), 0)
  const rows = children.length ? children : items
  const done = rows.filter(o => 'completed' in o ? o.completed : o.done).length
  return { items, children, done, total: rows.length, elapsed }
}

export function focusIn(sessions: Session[], start: string, end: string) {
  return sessions.reduce((ms, s) => {
    const day = dayKey(new Date(s.endedAt))
    return ms + (day >= start && day <= end ? s.elapsedMs : 0)
  }, 0)
}

export function saveItem(id: string, at: string, fields: PlanText, goal?: string, from?: string): Edit {
  const { title, note, category } = fields
  return { kind: 'save', id, from, at, text: { title: title.trim(), note: note.trim(), category }, goal }
}

export function move(item: Entry, at: string): Edit {
  return { kind: 'move', id: item.id, from: item.at, at }
}

export const monthOf = (day: string, m: number) => day.slice(0, 4) + '-' + pad(m)
