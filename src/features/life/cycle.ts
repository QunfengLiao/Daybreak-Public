import { localDate, shift, weekOf } from '../plans/calendar'
import { distance, validDay } from './dates'

export interface Entry {
  start: string
  end: string | null
}
export interface Cycle {
  kind: 'cycle'
  entries: Entry[]
  reminder: string | null
}
export interface Draft {
  original: string
  start: string
  end: string
}

export const firstDay = '1900-01-01'
export const lastDay = '2100-12-31'

export function duration(item: Entry, today: string) {
  return distance(item.start, item.end ?? today) + 1
}

export function onDay(entries: Entry[], day: string) {
  return entries.find((item) => item.start <= day && (!item.end || day <= item.end))
}

export function monthDays(first: string) {
  const leading = weekOf(first).indexOf(first)
  const date = localDate(first)
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return { leading, days: Array.from({ length: count }, (_, i) => shift(first, i)) }
}

export function problem({ start, end, original }: Draft, entries: Entry[], today: string) {
  if (!validDay(start) || start < firstDay || start > today || (end && (!validDay(end) || end > today))) {
    return '请填写有效日期，最晚可记录到今天。'
  }
  if (end && end < start) return '结束日期不能早于开始日期。'
  const overlap = entries.some(
    (item) => item.start !== original && item.start <= (end || today) && (!item.end || item.end >= start),
  )
  return overlap ? '这段时间已有记录，请调整日期。' : ''
}

export function revise(entries: Entry[], draft: Draft, remove = false) {
  const updated = entries.filter((item) => item.start !== draft.original)
  if (!remove) updated.push({ start: draft.start, end: draft.end || null })
  return updated.sort((a, b) => b.start.localeCompare(a.start))
}

export function reminderAfter(start: string, days: string) {
  if (!validDay(start) || !/^\d{1,5}$/.test(days) || Number(days) < 1 || Number(days) > distance(start, lastDay))
    return ''
  return shift(start, Number(days))
}
