import { expect, it, vi } from 'vitest'
import { invoke } from '@tauri-apps/api/core'
import { art } from '../src/features/postcards/gallery'
import {
  clip,
  eventDate,
  glyphs,
  initialPage,
  paginate,
  personalArt,
  wrap,
  type Subject,
} from '../src/features/share/model'
import { packet, save } from '../src/features/share/export'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))

const day = '2026-12-26'
const privateArt = { ...art(3), id: 'mine-1', personal: true, src: 'data:image/jpeg;base64,PRIVATE' }

it('starts with public art, completed counts, and no task titles, notes, or personal media', () => {
  const data = initialPage(
    {
      kind: 'plans',
      day,
      rows: [
        { id: 'aa', title: '开会', completed: true },
        { id: 'bb', title: '体检', completed: false },
      ],
    },
    privateArt,
  )
  expect(data.tasks).toEqual([])
  expect(data.counter).toEqual({ lead: '完成', value: '1', unit: '/ 2' })
  expect(data.art).toBe(art(6))
  expect(JSON.stringify(data)).not.toMatch(/体检|开会|PRIVATE/)
})

it('does not inject body, date of birth, name or files as default poster content', () => {
  const journal: Subject = { kind: 'journal', day, body: '朋友的秘密', image: 'PRIVATE' }
  const occasion: Subject = {
    kind: 'occasion',
    day,
    event: {
      mode: 'birthday',
      title: '小蓝生日',
      date: '',
      id: 'e1',
      image: 'PRIVATE',
      repeat: { calendar: 'solar', month: 1, day: 7, year: 1989, leap: false },
    },
  }
  for (const s of [journal, occasion]) {
    expect(personalArt(s)?.src).toBe('PRIVATE')
    expect(JSON.stringify(initialPage(s, privateArt))).not.toMatch(/朋友的秘密|小蓝|PRIVATE|1989|01-07/)
  }
  expect(initialPage(occasion, privateArt).counter?.value).toBe('12')
  expect(initialPage(occasion, privateArt).datePrefix).toBe('截至')
  expect(eventDate(occasion)).toEqual({ label: '生日日期', datePrefix: '生日', date: '2027-01-07' })
  expect(initialPage(journal, privateArt, '2027-01-01').heading).not.toContain('今日')
  expect(initialPage({ ...occasion, day: '2027-01-07' }, privateArt).heading).toBe('生日快乐')
  expect(initialPage({ ...occasion, day: '2027-01-07' }, privateArt).counter).toBeUndefined()
})

it('distinguishes elapsed, remaining and zero days without off-by-one anniversary errors', () => {
  const count = (date: string) =>
    initialPage(
      {
        kind: 'occasion',
        event: { mode: 'together', date, id: 'e', title: '私密' },
        day,
      },
      art(1),
    ).counter
  expect(count('2026-12-25')).toEqual({ lead: '已经', value: '1', unit: '天' })
  expect(count('2026-12-27')).toEqual({ lead: '还有', value: '1', unit: '天' })
  expect(count(day)).toBeUndefined()
})

it('wraps Chinese punctuation, preserves paragraphs, and does not split family emoji or omit overflow', () => {
  const measure = (v: string) => glyphs(v).length
  expect(wrap('风停了。', measure, 3)).toEqual(['风停', '了。'])
  expect(wrap('读过《小城》', measure, 3)).toEqual(['读过', '《小', '城》'])
  expect(wrap('故事\r\n\n下一页', measure, 8)).toEqual(['故事', '', '下一页'])
  expect(clip('甲👨‍👩‍👧‍👦乙', 2)).toBe('甲👨‍👩‍👧‍👦…')
  const rows = Array.from({ length: 86 }, (_, i) => ({ text: String(i) }))
  const pages = paginate(rows, 5, 14)
  expect(pages[0]).toHaveLength(5)
  expect(pages.flat()).toEqual(rows)
  const paragraphs = ['甲', '乙', '丙', '', '丁', '戊', '己'].map((text) => ({ text }))
  expect(paginate(paragraphs, 5, 14).map((page) => page.map((row) => row.text).join(''))).toEqual([
    '甲乙丙',
    '丁戊己',
  ])
  expect(paginate([], 5, 14)).toEqual([[]])
})

it('sends one raw PNG or a bounded little-endian sequence for multi-page export', async () => {
  const a = new Blob([new Uint8Array([7, 9])])
  const b = new Blob([new Uint8Array([4])])
  expect(packet([a])).toBe(a)
  expect(Array.from(new Uint8Array(await packet([a, b]).arrayBuffer()))).toEqual([2, 0, 0, 0, 7, 9, 1, 0, 0, 0, 4])
})

it('separates dates from the entry title and respects the day selected for a past plan', () => {
  const data = initialPage(
    { kind: 'plans', day, rows: [{ id: 'a', title: '私人', completed: false }] },
    art(1),
    '2027-01-01',
  )
  expect(data.heading + data.category).not.toContain('今')
  const subject = {
    kind: 'occasion',
    day,
    event: { title: '日期名', mode: 'together', date: '2026-02-18', id: 'priv' },
  } as const
  expect(eventDate(subject)).toEqual({ date: '2026-02-18', label: '相伴起点', datePrefix: '相伴始于' })
  expect(JSON.stringify(initialPage(subject, art(1)))).not.toMatch(/2026-02-18|日期名|priv/)
})

it('exports the actual preview frame, orders other pages, and respects native cancellation', async () => {
  const frame = (value: number) =>
    ({
      toBlob: (callback: BlobCallback) => callback(new Blob([new Uint8Array([value])], { type: 'image/png' })),
    }) as HTMLCanvasElement
  const draw = vi.fn((n: number) => frame(n + 1))
  const artwork = { count: 3, draw }
  const send = vi.mocked(invoke)
  send.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
  expect(await save(day, artwork, frame(7), 1, false)).toBe(false)
  expect(draw).not.toHaveBeenCalled()
  expect(send).toHaveBeenCalledWith('save_poster', new Uint8Array([7]), {
    headers: { 'x-daybreak-date': day, 'x-daybreak-pages': '1' },
  })
  expect(await save(day, artwork, frame(7), 1, true)).toBe(true)
  expect(draw.mock.calls).toEqual([[0], [2]])
  expect(send).toHaveBeenCalledWith('save_poster', new Uint8Array([1, 0, 0, 0, 1, 1, 0, 0, 0, 7, 1, 0, 0, 0, 3]), {
    headers: { 'x-daybreak-date': day, 'x-daybreak-pages': '3' },
  })
  await expect(save(day, { count: 21, draw }, frame(7), 1, true)).rejects.toThrow('20 张')
  expect(send).toHaveBeenCalledTimes(2)
})
