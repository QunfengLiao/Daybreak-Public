import { expect, it } from 'vitest'
import { shift } from '../src/features/plans/calendar'
import {
  art, chapter, classic, dailyArt, dailyPhoto, drawings, emptyGallery, forgetPhoto, nextPhotos, photoIndex, reel,
  scheduledId, selection, type Print, type Shelf, weekly, withSkin,
} from '../src/features/postcards/gallery'
import { solarTerm } from '../src/features/postcards/terms'

const monday = '2026-12-21'
function shelf(): Shelf {
  return {
    state: { ...emptyGallery }, today: '2026-12-26', events: [], album: [], skin: null,
    available: new Map([...drawings, ...classic].map(p => [p.id, p])),
  }
}

it('previews photo defaults without rewriting a fixed picture, a manual pick, or a past day', () => {
  const s = shelf()
  s.skin = { ...art(3), id:'skin', personal:true }
  s.available.set('skin', s.skin)
  const prior = { ...emptyGallery, mode:'fixed' as const, fixed:'p07', skinRule:false as const,
    history:{ [monday]:'p04' }, choices:{ [s.today]:'p06' } }
  s.state = withSkin(prior, s.today, true, true)
  expect(selection(s, s.today)).toBe(s.skin)
  expect(selection(s, monday)).toBe(art(4))
  expect(prior.choices[s.today]).toBe('p06')
  s.state = withSkin({ ...prior, skinRule:s.today }, s.today, true)
  expect(selection(s, s.today)).toBe(s.skin)
  expect(selection(s, shift(s.today,1))).toBe(s.skin)
  s.state = withSkin(prior, s.today, false)
  expect(selection(s, s.today)).toBe(art(6))
  expect(selection(s, shift(s.today,1))).toBe(art(7))
  expect(withSkin(prior, s.today, true)).toBe(prior)
})

it('gives a new illustration each day of a chapter, at both calendar limits and across the year', () => {
  expect(drawings.length).toBe(49)
  expect(new Set(drawings.map(p => p.id)).size).toBe(drawings.length)
  expect(new Set(drawings.map(p => p.src)).size).toBe(drawings.length)
  expect(weekly.length).toBe(42)
  expect(chapter(monday).map(p => p.title)).toEqual([
    '早班电车', '面包出炉', '雨天书店', '街角花市', '最后一场电影', '蓝色水族馆', '桥边的烟花',
  ])
  expect(dailyArt('2026-12-26')).toBe(art(6))
  expect(dailyArt('2026-12-28').chapter).toBe('沿海慢车')
  for (const d of ['1900-01-01', '2025-01-01', '2028-02-29', '2100-12-31']) {
    expect(dailyArt(d).title).toBeTruthy()
    expect(chapter(d)).toHaveLength(7)
    expect(new Set(nextPhotos(d).map(p => p.id)).size).toBe(7)
  }
})

it('uses the actual lunar and solar date and keeps private names out of public artwork', () => {
  expect(solarTerm('2026-12-22')?.name).toBe('冬至')
  expect(solarTerm('2027-04-20')?.name).toBe('谷雨')
  expect(solarTerm('2027-06-21')?.name).toBe('夏至')
  expect(solarTerm('2030-01-01')).toBeUndefined()
  expect(dailyArt('2027-02-06')).toBe(art(45))
  expect(dailyArt('2027-09-15')).toBe(art(46))
  const item = dailyArt(monday, [{ mode: 'birthday', date: '1978-12-21', id: '1', title: '绝密姓名' }])
  expect(item).toBe(art(43))
  expect(JSON.stringify(item)).not.toContain('绝密姓名')
})

it('restores legacy selections, uses past pictures even after a mode change, and removes deleted media references', () => {
  const s = shelf()
  expect(selection(s, monday, '雪山小屋')).toBe(classic[1])
  s.state = { ...s.state, mode: 'fixed', fixed: 'p08', history: { [monday]: 'p01' } }
  expect(selection(s, monday)).toBe(art(1))
  expect(selection(s, s.today)).toBe(art(8))
  s.state = { ...s.state, choices: { [monday]: 'p08' }, favorites: { p08: monday } }
  expect(selection(s, monday)).toBe(art(8))
  expect(forgetPhoto(s.state, 'p08')).toMatchObject({ favorites: {}, mode: 'daily', choices: {} })
  const mine = { ...art(3), id: 'mine-1', personal: true }
  s.state = { ...emptyGallery, mode: 'album' }
  s.album = [mine, { ...mine, id: 'mine-2' }]
  for (const p of s.album) s.available.set(p.id, p)
  expect(scheduledId(s, monday)).not.toBe(scheduledId(s, shift(monday, 1)))
  expect(scheduledId(s, monday)).toBe(scheduledId(s, shift(monday, 2)))
})

it('never requires a network request to render the initial frame, and deduplicates slides', () => {
  const s = shelf()
  s.state = { ...emptyGallery, mode: 'online' }
  expect(selection(s, s.today)).toBe(dailyArt(s.today))
  const photo = dailyPhoto(s.today)
  const print: Print = { ...photo, caption: '', src: 'data:image/jpeg;base64,abc' }
  s.available.set(print.id, print)
  expect(selection(s, s.today)).toBe(print)
  const slides = reel(s, s.today, print)
  expect(slides[0]).toBe(print)
  expect(new Set(slides).size).toBe(slides.length)
  const ids = Array.from({ length: 56 }, (_, i) => dailyPhoto(shift(monday, i)).id)
  expect(new Set(ids).size).toBe(photoIndex.size)
})
