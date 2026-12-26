import { describe, type Occasion } from '../life/dates'
import { art, dailyArt, type Print } from '../postcards/gallery'

export type Task = { id: string; title: string; completed: boolean }
export type Subject =
  | { kind: 'plans'; day: string; rows: Task[] }
  | { kind: 'journal'; day: string; body: string; image?: string }
  | { kind: 'occasion'; day: string; event: Occasion }

export const styles = { paper: '纸上手帐', film: '电影画幅', press: '杂志封面' }
export const heights = { '3:4': 1440, '9:16': 1920, '1:1': 1080 }
export type Style = keyof typeof styles
export type Ratio = keyof typeof heights
export type Counter = { lead: string; value: string; unit: string }
export type PageData = {
  kind: Subject['kind']
  category: string
  heading: string
  text: string
  counter?: Counter
  style: Style
  date: string
  datePrefix?: string
  art: Print
  tasks: Task[]
}

export function primaryArt(subject: Subject, current: Print | null) {
  if (subject.kind === 'occasion') {
    return art({ birthday: 43, annual: 44, together: 44, until: 49, since: 15 }[subject.event.mode])
  }
  // Do not reveal the cover photo, a personal album, or a private birthday via an automatic choice.
  if (!current || current.personal || (current.chapter === '特别邮戳' && current !== dailyArt(subject.day)))
    return dailyArt(subject.day)
  return current
}

// Showing an occasion date is a separate opt-in. For a birthday share only
// the next occurrence, even when the source contains a full birth year.
export function eventDate(subject: Extract<Subject, { kind: 'occasion' }>) {
  const { target } = describe(subject.event, subject.day)
  const [label, datePrefix] = {
    birthday: ['生日日期', '生日'],
    annual: ['纪念日期', '纪念日'],
    together: ['相伴起点', '相伴始于'],
    since: ['起始日期', '始于'],
    until: ['目标日期', '目标日'],
  }[subject.event.mode]
  return target ? { label, date: target, datePrefix } : null
}

// Only these deliberately constructed fields can reach the canvas. In particular,
// there is no source event, notebook entry, file name, note or raw plan list.
export function initialPage(subject: Subject, current: Print | null, today = subject.day): PageData {
  const artwork = primaryArt(subject, current)
  const isToday = subject.day === today
  const base = { kind: subject.kind, date: subject.day, art: artwork, tasks: [], text: '' }
  if (subject.kind === 'plans') {
    const done = subject.rows.filter((row) => row.completed).length
    const total = subject.rows.length
    return {
      ...base,
      style: 'paper',
      category: isToday ? '今日计划' : '计划清单',
      heading: total > 0 && done === total ? '一件不落' : isToday ? '今天的进度' : '这一天的计划',
      counter: { lead: '完成', value: done.toString(), unit: '/ ' + total },
    }
  }
  if (subject.kind === 'journal') {
    return {
      ...base,
      style: 'paper',
      category: '日记',
      heading: isToday ? '今日手记' : '这一天的手记',
      text: artwork.caption,
    }
  }
  const { days, target } = describe(subject.event, subject.day)
  const mode = subject.event.mode
  const together = mode === 'together'
  const heading = {
    birthday: days === 0 ? '生日快乐' : '生日倒计时',
    annual: days === 0 ? '纪念日快乐' : '我们的纪念日',
    together: days > 0 ? '相见的日子' : '我们在一起',
    until: '期待的那一天',
    since: '从那天起',
  }[mode]
  const category = {
    birthday: '生日',
    annual: '纪念日',
    together: '相伴',
    until: '倒数日',
    since: '正数日',
  }[mode]
  const lead = days > 0 ? '还有' : mode === 'until' ? '已过' : '已经'
  return {
    ...base,
    heading,
    category,
    style: together ? 'film' : 'paper',
    datePrefix: days === 0 ? '' : '截至',
    counter: target && days !== 0 ? { lead, value: Math.abs(days).toString(), unit: '天' } : undefined,
    text: days === 0 && mode !== 'birthday' && mode !== 'annual' ? '就是今天。' : '',
  }
}

export function personalArt(subject: Subject): Print | undefined {
  const src = subject.kind === 'journal' ? subject.image : subject.kind === 'occasion' ? subject.event.image : ''
  if (src)
    return {
      src,
      personal: true,
      title: subject.kind === 'journal' ? '手记照片' : '日子照片',
      caption: '',
      id: 'attached',
      chapter: '我的照片',
    }
}

const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' }) : null
export function glyphs(value: string) {
  return segmenter ? Array.from(segmenter.segment(value), (item) => item.segment) : Array.from(value)
}

export function clip(text: string, max: number) {
  const parts = glyphs(text)
  return parts.length > max ? parts.slice(0, max).join('') + '…' : text
}

const closing = /^[，。！？；：、）》」』】…,.!?:;”’％%)]$/u
const opening = /^[「『《（【“‘(]$/u

// Never split an emoji family or a combining sequence. Keep closing punctuation
// with the preceding glyph and start a new line before an opening bracket.
export function wrap(value: string, measure: (line: string) => number, width: number) {
  const rows: string[] = []
  const paragraphs = value.replace(/\r\n?/g, '\n').trim().split('\n')
  if (!value.trim()) return rows
  for (const paragraph of paragraphs) {
    let line: string[] = []
    for (const char of glyphs(paragraph)) {
      if (line.length && measure(line.join('') + char) > width) {
        let moving = ''
        if (line.length > 1 && (opening.test(line.at(-1)!) || closing.test(char))) moving = line.pop()!
        rows.push(line.join('').trimEnd())
        line = moving ? [moving] : []
        if (!char.trim() && !line.length) continue
      }
      line.push(char)
    }
    rows.push(line.join('').trimEnd())
  }
  return rows
}

export type Row = { text: string; check?: boolean; indent?: boolean }
export function paginate(rows: Row[], first: number, following: number) {
  const pages: Row[][] = []
  let start = 0
  while (start < rows.length) {
    let end = Math.min(rows.length, start + (pages.length ? following : first))
    // Prefer a nearby paragraph break to a lone opening line. Blank paragraph
    // separators at page edges become the page break itself.
    if (end < rows.length && rows[end].text) {
      for (let i = end - 1; i >= Math.max(start + 1, end - 3); i--) {
        if (!rows[i].text) {
          end = i
          break
        }
      }
      if (rows.length - end === 1 && end - start > 3) end -= 2
    }
    const page = rows.slice(start, end)
    while (page.length && !page.at(-1)!.text) page.pop()
    if (page.length) pages.push(page)
    start = end
    while (start < rows.length && !rows[start].text) start++
  }
  return pages.length ? pages : [[]]
}
