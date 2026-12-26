import { glyphs, wrap, type Counter, type PageData, type Row } from './model'
import { localDate } from '../plans/calendar'

export type Context = CanvasRenderingContext2D
export const charcoal = '#203c38'
export const vermilion = '#be5035'
export const paper = '#fcf7eb'
export const serif = '"Notebook Serif", "Songti SC", SimSun, serif'
export const sans = '"Notebook Sans", "Microsoft YaHei", sans-serif'
export const display = 'Georgia, "Notebook Serif", serif'

export function font(c: Context, size: number, face = serif, weight = 550) {
  c.font = weight + ' ' + size + 'px ' + face
}

export function label(
  c: Context,
  text: string,
  x: number,
  y: number,
  color: string,
  size: number,
  options: { face?: string; weight?: number; align?: CanvasTextAlign; width?: number; floor?: number } = {},
) {
  const { face = serif, weight = 550, align = 'left', width = 970 } = options
  let px = size
  font(c, px, face, weight)
  const min = Math.min(options.floor ?? (width >= 680 ? 28 : 35), px)
  while (px > min && c.measureText(text).width > width) {
    px = Math.max(min, px - 2)
    font(c, px, face, weight)
  }
  if (c.measureText(text).width > width) {
    const parts = glyphs(text)
    while (parts.length > 1 && c.measureText(parts.join('') + '…').width > width) parts.pop()
    text = parts.join('') + '…'
  }
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.fillText(text, x, y)
  return c.measureText(text).width
}

// Long headlines beside the counter get a second line rather than competing
// with the number. The editor limits the headline to 24 characters.
export function sideTitle(
  c: Context,
  text: string,
  x: number,
  y: number,
  color: string,
  size: number,
  width: number,
  weight: number,
) {
  font(c, 40, serif, weight)
  if (c.measureText(text).width <= width) {
    label(c, text, x, y, color, size, { weight, width })
    return
  }
  const parts = glyphs(text)
  let middle = Math.ceil(parts.length / 2)
  if (/^[，。！？、）》】”]/u.test(parts[middle])) middle++
  label(c, parts.slice(0, middle).join(''), x, y - 24, color, 42, { weight, width, floor: 30 })
  label(c, parts.slice(middle).join(''), x, y + 25, color, 42, { weight, width, floor: 30 })
}

export function stroke(c: Context, path: string, color: string, thickness = 2) {
  c.strokeStyle = color
  c.lineWidth = thickness
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.stroke(new Path2D(path))
}

export function dateLine(day: string, prefix = '') {
  return day
    ? (prefix ? prefix + '  ' : '') + day.replaceAll('-', ' . ') + '   周' + '日一二三四五六'[localDate(day).getDay()]
    : ''
}

export function measureRows(c: Context, data: PageData, size: number) {
  const rows: Row[] = []
  const width = 912
  font(c, size, data.style === 'film' ? sans : serif, 480)
  const measure = (s: string) => c.measureText(s).width
  for (const item of data.tasks) {
    for (const [i, text] of wrap(item.title, measure, width - 70).entries()) {
      rows.push({ text, check: i === 0 ? item.completed : undefined, indent: true })
    }
  }
  for (const text of wrap(data.text, measure, width)) rows.push({ text })
  return rows
}

export function writeRows(
  c: Context,
  rows: Row[],
  top: number,
  step: number,
  size: number,
  color: string,
  accent: string,
  face = serif,
  ruled = false,
) {
  for (const [i, row] of rows.entries()) {
    const y = Math.round(top + step * i + size)
    if (ruled) stroke(c, 'M80 ' + (y + 15) + 'h920', '#c0ad893d', 1.5)
    if (row.check !== undefined) {
      c.save()
      c.translate(101, y - size * 0.36)
      stroke(c, 'M-3 -17C21 -18 24 14 2 17C-22 21 -24 -16 -2 -17', row.check ? accent : color, 2.6)
      if (row.check) stroke(c, 'M-10 -1L-1 8Q8 -8 24 -22', accent, 4.6)
      c.restore()
    }
    label(c, row.text, row.indent ? 144 : 82, y, color, size, { face, weight: 480, width: row.indent ? 855 : 920 })
  }
}

export function metric(
  c: Context,
  value: Counter,
  x: number,
  y: number,
  size: number,
  ink: string,
  accent: string,
  anchor: 'left' | 'center' | 'right' = 'left',
  maxWidth = 905,
) {
  const { lead, value: number, unit } = value
  const group = (scale: number) => {
    const px = Math.round(size * scale)
    const textSize = Math.round(Math.min(50, size * 0.34) * scale)
    const unitSize = unit.startsWith('/') ? Math.round(px * 0.59) : textSize
    const gap = Math.round(px * 0.14)
    font(c, textSize, sans, 500)
    const a = c.measureText(lead).width
    font(c, px, display, 600)
    const b = c.measureText(number).width
    font(c, unitSize, unit.startsWith('/') ? display : sans, 500)
    const width = a + b + c.measureText(unit).width + gap * 2
    return { width, a, b, gap, px, textSize, unitSize }
  }
  const natural = group(1)
  const v = natural.width > maxWidth ? group(maxWidth / natural.width) : natural
  const start = x - (anchor === 'left' ? 0 : anchor === 'center' ? v.width / 2 : v.width)
  label(c, lead, start, y, ink, v.textSize, { face: sans, weight: 500 })
  label(c, number, start + v.a + v.gap, y, accent, v.px, { face: display, weight: 600 })
  label(c, unit, start + v.a + v.b + 2 * v.gap, y, ink, v.unitSize, {
    face: unit.startsWith('/') ? display : sans,
    weight: 500,
  })
}
