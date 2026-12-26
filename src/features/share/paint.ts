import logo from '../../../assets/daybreak.svg'
import {
  dateLine,
  display,
  charcoal,
  label,
  measureRows,
  metric,
  paper,
  sans,
  sideTitle,
  stroke,
  vermilion,
  writeRows,
  type Context,
} from './lettering'
import { heights, paginate, type PageData, type Ratio, type Row } from './model'

export type Assets = { photo: HTMLImageElement; logo: HTMLImageElement }
export type DownloadCode = { url: string; rows: string[] }
export async function loadAssets(src: string) {
  async function decode(url: string) {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  const [photo, mark] = await Promise.all([
    decode(src),
    decode(logo),
    document.fonts.load('550 48px "Notebook Serif"'),
    document.fonts.load('500 42px "Notebook Sans"'),
  ])
  return { photo, logo: mark }
}

function picture(c: Context, img: HTMLImageElement, x: number, y: number, w: number, h: number, focus: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const width = w / scale,
    height = h / scale
  const sx = (img.naturalWidth - width) * focus,
    sy = (img.naturalHeight - height) * focus
  c.drawImage(img, sx, sy, width, height, x, y, w, h)
}

function fill(c: Context, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function paperStock(c: Context, height: number, color: string) {
  fill(c, color, 0, 0, 1080, height)
  c.save()
  // A sparse, repeatable speckle on the stock. Never alter the photograph itself.
  let seed = 7601
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  c.fillStyle = '#69451a14'
  for (let i = 0; i < 4800; i++) c.fillRect(random() * 1080, random() * height, random() * 3, random() * 2)
  c.restore()
}

function stamp(c: Context, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.rotate(0.18)
  c.scale(size, size)
  c.strokeStyle = vermilion
  c.fillStyle = '#fdf6e7'
  c.beginPath()
  c.arc(0, 0, 82, 0, Math.PI * 2)
  c.fill()
  for (const radius of [75, 67]) {
    c.lineWidth = radius > 70 ? 4 : 2
    c.beginPath()
    c.arc(0, 0, radius, 0, Math.PI * 2)
    c.stroke()
  }
  c.fillStyle = vermilion
  for (const [u, v, a] of [
    [-33, -9, -0.45],
    [-12, -29, -0.17],
    [12, -29, 0.17],
    [33, -9, 0.45],
  ]) {
    c.beginPath()
    c.ellipse(u, v, 9, 13.5, a, 0, Math.PI * 2)
    c.fill()
  }
  c.fill(new Path2D('M-26 15C-37 28 -29 41 -13 35Q0 30 14 35C29 40 37 26 26 15L13 -1Q0 -14 -12 -1Z'))
  c.restore()
}

function tape(c: Context, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.083)
  c.fillStyle = '#e6ca8bdc'
  c.fill(
    new Path2D(
      'M-135 -29H136L132 -17L137 -9L132 -1L136 9L133 17L135 29H-136L-132 15L-137 5L-132 -4L-135 -12L-132 -21Z',
    ),
  )
  for (let i = 0; i < 24; i++) {
    const n = -119 + 10 * i
    stroke(c, 'M' + n + ' -28l-10 56', '#fff3c52b', 2.5)
  }
  c.restore()
}

function star(c: Context, x: number, y: number, scale: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.fillStyle = color
  c.fill(new Path2D('M0 -36Q3 -4 32 0Q3 3 0 36Q-3 4 -32 0Q-3 -4 0 -36Z'))
  c.restore()
}

type Composition = {
  c: Context
  data: PageData
  assets: Assets
  h: number
  short: boolean
  tall: boolean
  rows: Row[]
  count: number
  page: number
  step: number
  typeSize: number
  focus: number
  code: DownloadCode | null
  extra: number
}

const dateOrPage = (p: Composition) =>
  [dateLine(p.data.date, p.data.datePrefix), p.count > 1 ? p.page + 1 + ' / ' + p.count : '']
    .filter(Boolean)
    .join('      ')

// Reserve a full footer before laying out the picture, body and attribution.
// The square includes a four-module blank margin, including on dark stock.
function downloadFooter(p: Composition, color: string, rule: string, detail: string, magazine = false) {
  const { c, h, assets, data, code } = p
  if (!code) return
  const edge = magazine ? 72 : 80
  const center = h - 106
  const size = (code.rows.length + 8) * 4
  const x = 1080 - edge - size
  const y = center - size / 2
  fill(c, rule, edge, h - 213, 1080 - edge * 2, magazine ? 3 : 2)
  if (data.art.author && !p.page) {
    label(c, 'Photo · ' + data.art.author + ' / CC0', edge, h - 231, color, 20, { face: sans, width: 900 })
  }
  c.drawImage(assets.logo, edge, center - 35, 70, 70)
  label(c, 'Daybreak', edge + 88, center + (detail ? -1 : 14), color, 42, { face: display, weight: 600 })
  if (detail) label(c, detail, edge + 89, center + 37, color, 24, { face: sans, width: 468, weight: 460 })
  label(c, '扫码下载', x - 26, center + 10, color, 28, { face: sans, align: 'right', weight: 520 })
  fill(c, '#fff', x, y, size, size)
  code.rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '1') fill(c, '#102523', x + 16 + i * 4, y + 16 + j * 4, 4, 4)
    }
  })
}

function footer(p: Composition, color: string, rule: string, bottomLabel?: string) {
  const { c, data, assets, h } = p
  if (p.code) return downloadFooter(p, color, rule, bottomLabel ?? dateOrPage(p))
  stroke(c, 'M80 ' + (h - 129) + 'H1000', rule, 1.7)
  c.drawImage(assets.logo, 78, h - 88, 50, 50)
  label(c, 'Daybreak', 141, h - 51, color, 39, { face: display, weight: 600 })
  const right = bottomLabel ?? dateOrPage(p)
  if (right) label(c, right, 998, h - 53, color, 28, { face: sans, weight: 480, width: 588, align: 'right' })
  if (data.art.author && !p.page) {
    label(c, 'Photo · ' + data.art.author + ' / CC0', 80, h - 147, color, 20, { face: sans, width: 905, weight: 440 })
  }
}

function scrapbook(p: Composition) {
  const { c, assets, data, h, rows, step, typeSize, short, tall, focus } = p
  paperStock(c, h, paper)
  const textTop = h - p.extra - (data.art.author ? 214 : 180) - rows.length * step
  const large =
    !!data.counter &&
    (rows.length === 0 || (!short && data.kind === 'occasion' && rows.length <= 2) || (tall && rows.length <= 2))
  const titleH = large ? (short ? 230 : tall ? 342 : 292) : short ? 118 : 150
  const top = textTop - titleH
  const y = short ? 63 : 84
  const imageH = top - y - (short ? 53 : 69)
  c.save()
  c.translate(540, y + imageH / 2)
  c.rotate(-0.021)
  c.shadowColor = '#3b21182e'
  c.shadowBlur = 28
  c.shadowOffsetY = 11
  fill(c, '#fffef8', -477, -imageH / 2 - 21, 954, imageH + 49)
  c.shadowColor = 'transparent'
  picture(c, assets.photo, -456, -imageH / 2, 912, imageH, focus)
  c.restore()
  tape(c, 530, y - 11)
  stamp(c, 927, y + imageH - 11, short ? 0.76 : 0.96)
  if (large) {
    const heading = label(c, data.heading, 540, top + (short ? 64 : 86), charcoal, short ? 64 : 77, {
      align: 'center',
      width: 845,
      weight: 690,
    })
    if (heading < 766) {
      star(c, 540 - heading / 2 - 63, top + (short ? 39 : 57), 0.54, vermilion)
      star(c, 540 + heading / 2 + 63, top + (short ? 39 : 57), 0.54, vermilion)
    }
    metric(
      c,
      data.counter!,
      540,
      textTop - (rows.length ? 43 : 14),
      short ? 138 : tall ? 206 : 175,
      charcoal,
      vermilion,
      'center',
    )
  } else if (data.counter) {
    sideTitle(c, data.heading, 80, top + (short ? 70 : 91), charcoal, 64, 520, 690)
    metric(c, data.counter, 1000, top + (short ? 70 : 91), 89, charcoal, vermilion, 'right', 360)
  } else {
    const width = label(c, data.heading, 80, top + (short ? 70 : 90), charcoal, short ? 66 : 78, {
      width: 885,
      weight: 680,
    })
    const base = top + (short ? 91 : 116)
    stroke(c, 'M81 ' + base + 'q' + width * 0.4 + ' -12 ' + width * 0.84 + ' -5', '#cf724f', 5)
  }
  if (large && rows.length === 1 && !rows[0].indent) {
    label(c, rows[0].text, 540, textTop + typeSize, charcoal, typeSize, { width: 920, weight: 480, align: 'center' })
  } else {
    writeRows(c, rows, textTop, step, typeSize, charcoal, vermilion, undefined, true)
  }
  footer(p, charcoal, '#bcb59f')
}

function cinematic(p: Composition) {
  const { c, assets, data, h, rows, step, short, tall, typeSize, focus } = p
  const background = '#101d29'
  const white = '#fff8e6',
    gold = '#ffd389'
  const end = h - p.extra - (data.art.author ? 210 : 174)
  const content = end - rows.length * step
  const titleY = content - (rows.length ? 52 : short ? 44 : 94)
  const hasSpace = !short || !rows.length
  const textStart = titleY - (data.counter ? (hasSpace ? 299 : 206) : 90)
  const imageEnd = Math.min(h, Math.max(Math.round(h * 0.61), titleY + (tall ? 125 : 83)))
  fill(c, background, 0, 0, 1080, h)
  picture(c, assets.photo, 0, 0, 1080, imageEnd, focus)
  const fade = c.createLinearGradient(0, Math.max(0, textStart - 364), 0, imageEnd)
  fade.addColorStop(0, '#101d2900')
  fade.addColorStop(0.45, '#101d29a6')
  fade.addColorStop(0.84, '#101d29ec')
  fade.addColorStop(1, background)
  c.fillStyle = fade
  c.fillRect(0, 0, 1080, imageEnd + 1)
  const shade = c.createLinearGradient(0, 0, 0, 255)
  shade.addColorStop(0, '#10203099')
  shade.addColorStop(1, '#10203000')
  c.fillStyle = shade
  c.fillRect(0, 0, 1080, 255)
  star(c, 98, 97, 0.86, gold)
  label(c, data.category, 144, 108, white, 32, { face: sans, weight: 490 })
  if (data.date)
    label(c, dateLine(data.date, data.datePrefix), 1000, 107, white, 29, { face: sans, align: 'right', weight: 480 })
  if (data.counter)
    metric(c, data.counter, 78, titleY - (hasSpace ? 152 : 123), hasSpace ? (tall ? 257 : 204) : 131, white, gold)
  label(c, data.heading, 76, titleY, white, short ? 78 : 93, { weight: 680, width: 926 })
  writeRows(c, rows, content, step, typeSize, white, gold, sans)
  footer(p, '#e9e3d7', '#ffffff41', p.count > 1 ? '1 / ' + p.count : data.art.personal ? '' : data.art.title)
}

function press(p: Composition) {
  const { c, data, assets, h, rows, step, short, tall, typeSize, focus } = p
  const [stock, ink, accent] =
    data.category === '生日'
      ? ['#ffe5d4', '#3b262c', '#b73433']
      : data.category === '相伴'
        ? ['#f7e0df', '#2e2030', '#9d3243']
        : data.kind === 'plans'
          ? ['#ffdf72', '#21221e', '#a33420']
          : ['#e4eadd', '#172f35', '#b64232']
  paperStock(c, h, stock)
  const base = h - p.extra - (data.art.author ? 203 : 160) - rows.length * step
  const compact = short && rows.length > 1
  const head = compact ? 104 : 125
  label(c, 'Daybreak', 67, head, ink, compact ? 82 : 99, { face: display, weight: 660 })
  label(c, dateOrPage(p) || data.category, 1006, head - 3, ink, 28, { align: 'right', face: sans, width: 477 })
  fill(c, ink, 72, head + 26, 936, 4)
  const y = head + (compact ? 144 : tall ? 267 : 200)
  if (data.counter) {
    const side = data.counter.value.length >= 4 ? 474 : 405
    sideTitle(c, data.heading, 68, y - 22, ink, compact ? 60 : 81, 906 - side, 755)
    metric(c, data.counter, 1003, y - 21, compact ? 105 : tall ? 182 : 157, ink, accent, 'right', side)
  } else {
    label(c, data.heading, 68, y - 20, ink, compact ? 86 : tall ? 144 : 116, { weight: 760, width: 798 })
    star(c, 953, y - (compact ? 54 : 64), 1.49, accent)
  }
  const imageTop = y + (compact ? 17 : 32)
  const imageH = base - imageTop - (rows.length ? 47 : 8)
  picture(c, assets.photo, 72, imageTop, 936, imageH, focus)
  c.lineWidth = 3
  c.strokeStyle = ink
  c.strokeRect(72, imageTop, 936, imageH)
  writeRows(c, rows, base, step, typeSize, ink, accent)
  if (p.code) {
    const detail = data.art.personal ? data.category : data.category + '   /   ' + data.art.title
    return downloadFooter(p, ink, ink, detail, true)
  }
  if (data.art.author)
    label(c, 'Photo · ' + data.art.author + ' / CC0', 74, h - 141, ink, 20, { face: sans, width: 900 })
  fill(c, ink, 72, h - 114, 936, 3)
  c.drawImage(assets.logo, 70, h - 91, 56, 56)
  label(c, data.category, 143, h - 51, ink, 33, { face: sans, weight: 610 })
  if (!data.art.personal)
    label(c, data.art.chapter + '   /   ' + data.art.title, 1006, h - 53, ink, 28, { width: 630, align: 'right' })
}

function continuation(p: Composition) {
  const { c, data, h, typeSize, step, rows, assets, focus } = p
  const dark = data.style === 'film'
  const ink = dark ? paper : charcoal
  const accent = dark ? '#fed48d' : vermilion
  if (dark) fill(c, '#101d29', 0, 0, 1080, h)
  else paperStock(c, h, paper)
  picture(c, assets.photo, 824, 67, 174, 134, focus)
  label(c, data.heading, 78, 159, ink, 65, { width: 702, weight: 650 })
  stroke(c, 'M81 243H1000', dark ? '#fff4' : '#d6cfbf', 2.5)
  writeRows(c, rows, 289, step, typeSize, ink, accent, dark ? sans : undefined, !dark)
  footer(p, ink, dark ? '#fff4' : '#d6cfbf')
}

export function compose(data: PageData, assets: Assets, ratio: Ratio, focus: number, code: DownloadCode | null = null) {
  const canvas = document.createElement('canvas')
  const h = heights[ratio],
    short = h === 1080,
    tall = h === 1920
  // Keep the same rasterization settings for previews and other pages in a set.
  const options: CanvasRenderingContext2DSettings = { alpha: false, willReadFrequently: true }
  const measure = canvas.getContext('2d', options)!
  const step = short ? 60 : 68
  const typeSize = short ? 38 : 41
  const rows = measureRows(measure, data, typeSize)
  const extra = code ? 84 : 0
  const pages = paginate(rows, short ? 3 : tall ? 8 : 5, Math.floor((h - extra - 459) / step))
  function draw(page: number, target = canvas) {
    target.width = 1080
    target.height = h
    const c = target.getContext('2d', options)!
    c.imageSmoothingQuality = 'high'
    c.save()
    const layout: Composition = {
      c,
      data,
      assets,
      focus,
      code,
      extra,
      rows: pages[page],
      h,
      short,
      tall,
      step,
      typeSize,
      count: pages.length,
      page,
    }
    if (page) continuation(layout)
    else ({ paper: scrapbook, film: cinematic, press })[data.style](layout)
    c.restore()
    return target
  }
  return { count: pages.length, draw }
}
