import { dayKey, localDate, shift } from '../plans/calendar'
import { lunarLabel, months } from './lunar'

export const modes = { birthday:'生日', annual:'纪念日', together:'在一起', until:'倒数日', since:'正数日' }
export type Mode = keyof typeof modes
export interface Anniversary {
  calendar:'solar' | 'lunar'
  month:number
  day:number
  leap:boolean
  year?:number
}
export interface Occasion {
  id:string
  title:string
  mode:Mode
  date:string
  repeat?:Anniversary
  remind?:number
  image?:string
}
export interface Life { kind:'life'; events:Occasion[]; important?:string }

// One reference for the whole book. Sorting never changes calendar or reminder order.
export function lifeRows({ events, important }: Life, today: string) {
  return events.map(event => describe(event, today)).sort((a, b) =>
    Number(b.event.id === important) - Number(a.event.id === important) ||
    Math.abs(a.days) - Math.abs(b.days),
  )
}

export function updateOccasion(life: Life, item: Occasion, remove: boolean, starred?: boolean): Life {
  const rest = life.events.filter(e => e.id !== item.id)
  const selected = life.important === item.id
  const important = !remove && (starred ?? selected) ? item.id : selected ? undefined : life.important
  return { kind: 'life', events: remove ? rest : [item, ...rest], important }
}
export const repeats = (mode:Mode) => mode === 'birthday' || mode === 'annual'
export const countsUp = (mode:Mode) => mode === 'since' || mode === 'together'
export const pad = (value:number) => String(value).padStart(2, '0')
export function validDay(day:string) {
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) && !day.startsWith('0000') && dayKey(localDate(day)) === day
}
export function distance(from:string, to:string) {
  return (Date.parse(to) - Date.parse(from)) / 86_400_000
}
export function fromDate(key:string):Anniversary {
  const [year, month, day] = key.split('-').map(Number)
  return { calendar:'solar', month, day, year, leap:false }
}
export function ruleFor(event:Occasion) {
  if (event.repeat) return event.repeat
  // Annual events in 0.2 used a single Gregorian date.
  return fromDate(event.date)
}
export function monthLength(r:Anniversary) {
  if (r.calendar === 'solar') return new Date(Date.UTC(r.year || 2000, r.month, 0)).getUTCDate()
  if (!r.year) return 30
  return months(r.year).find(m => m.month === r.month && m.leap === r.leap)?.length ?? 0
}
export function occurrence(r:Anniversary, year:number) {
  if (r.calendar === 'solar') {
    return year + '-' + pad(r.month) + '-' + pad(Math.min(r.day, monthLength({ ...r, year })))
  }
  const entries = months(year).filter(m => m.month === r.month)
  const month = entries.find(m => m.leap === r.leap) ?? entries[0]
  if (month) return shift(month.start, Math.min(r.day, month.length) - 1)
}
export function upcoming(r:Anniversary, from:string) {
  const y = Number(from.slice(0,4))
  const start = Math.max(r.year ?? 0, r.calendar === 'lunar' ? y - 1 : y)
  for (let year=start; year <= Math.max(start, y+1); ++year) {
    const key = occurrence(r, year)
    if (key && key >= from) return { key, year }
  }
}
export function ruleLabel(r:Anniversary) {
  return r.calendar === 'lunar' ? '农历' + lunarLabel(r) : '公历 ' + r.month + ' 月 ' + r.day + ' 日'
}
export function prettyDate(key:string) {
  return key ? localDate(key).toLocaleDateString('zh-CN', { year:'numeric', month:'long', day:'numeric' }) : ''
}
export function describe(event:Occasion, today:string) {
  const rule = repeats(event.mode) ? ruleFor(event) : undefined
  const next = rule && upcoming(rule, today)
  const target = rule ? next?.key ?? '' : event.date
  const days = target ? distance(today, target) : Infinity
  const prefix = !target ? '超出历表范围' : days === 0 ? '就是今天' : days > 0 ? '还有' : countsUp(event.mode) ? '已经' : '已过'
  const count = next && rule?.year ? next.year - rule.year : 0
  const milestone = count > 0 ? count + (event.mode === 'birthday' ? ' 岁生日' : ' 周年') : ''
  return { event, target, prefix, days, milestone, rule }
}
function reminderOccurrence(event: Occasion, day: string) {
  const row = describe(event, day)
  if (event.mode !== 'together' || event.date >= day) return row
  const next = upcoming(fromDate(event.date), day)
  if (!next) return row
  const years = next.year - Number(event.date.slice(0, 4))
  return { ...row, target: next.key, days: distance(day, next.key), milestone: years + ' 周年' }
}

// Use the same annual occurrence and inclusive date range as the calendar.
export function reminderStart(event: Occasion, today: string) {
  const lead = event.remind ?? 0
  const { target, days } = reminderOccurrence(event, today)
  if (lead < 0 || !target || days < 0) return
  return days <= lead ? today : shift(target, -lead)
}

export function reminders(events: Occasion[], day: string) {
  return events.flatMap(event => {
    const row = reminderOccurrence(event, day)
    return row.days >= 0 && row.days <= (event.remind ?? 0) ? [row] : []
  }).sort((a, b) => a.days - b.days)
}
