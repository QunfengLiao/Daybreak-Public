import { afterEach, expect, it, vi } from 'vitest'
import { shift } from '../src/features/plans/calendar'
import { loadGallery, saveGallery } from '../src/features/postcards/cache'
import {
  art, classic, dailyArt, drawings, emptyGallery, forgetPhoto, reel, selection, withSkin, type Shelf,
} from '../src/features/postcards/gallery'
import {
  moveMember, nameError, readGroups, removeGroup, saveGroup, setWeek, type PrintGroup,
} from '../src/features/postcards/groups'
import { weekPair } from '../src/features/postcards/week'

const monday = '2026-12-21'
const saturday = '2026-12-26'
const next = '2026-12-28'
const group: PrintGroup = {
  id: 'group-8c6f75b1-7da2-46b2-b5b0-996b7db06473', name: '海边的假期', ids: ['p08', 'mine-a', 'p10'],
}
function shelf(): Shelf {
  const mine = { ...art(9), id: 'mine-a', personal: true, chapter: '我的相册' }
  return {
    state: saveGroup(emptyGallery, group), today: saturday, events: [], album: [mine], skin: null,
    available: new Map([...drawings, ...classic, mine].map(p => [p.id, p])),
  }
}

afterEach(() => vi.unstubAllGlobals())

it('explains the current and next Monday even on special days and at the end of a year', () => {
  const s = shelf()
  const [a, b] = weekPair(s, '2026-12-25')
  expect(a).toMatchObject({ label: '本周', name: '小城七日', start: monday, range: '12/21 – 12/27' })
  expect(b).toMatchObject({ label: '下周', name: '沿海慢车', start: next, range: '12/28 – 01/03' })
  expect(selection(s, '2026-12-25')).toBe(art(47))
  expect(weekPair(s, next)[0].label).toBe('下周')
  expect(weekPair(s, '2100-12-31')).toHaveLength(1)
  s.state = { ...s.state, mode: 'online' }
  expect(weekPair(s, saturday).map(w => w.name)).toEqual(['海边散步', '森林手札'])
})

it('assigns exactly one week in selection order and preserves previous and deliberate daily choices', () => {
  const s = shelf()
  s.state = { ...s.state, choices: { [next]: 'p41' }, history: { [monday]: 'p12' } }
  s.state = setWeek(s.state, saturday, 'series-p15')
  expect(selection(s, monday)).toBe(art(12))
  expect(selection(s, saturday)).toBe(art(20))
  s.state = setWeek(s.state, shift(next, 5), group.id)
  expect(weekPair(s, saturday).map(w => w.name)).toEqual(['山野来信', group.name])
  expect(Array.from({length:7}, (_, i) => selection(s, shift(next, i))?.id))
    .toEqual(['p41', 'mine-a', 'p10', 'p08', 'mine-a', 'p10', 'p08'])
  expect(reel(s, shift(next, 1), s.album[0]).map(p => p.id)).toEqual(['mine-a','p10','p08'])
  expect(selection(s, shift(next, 7))).toBe(dailyArt(shift(next, 7)))
  s.state = setWeek(s.state, next)
  expect(selection(s, next)).toBe(art(41))
  expect(selection(s, '2027-01-01')).toBe(art(48))
})

it('pauses a continuous rotation for one exception and restores it on schedule without rewriting history', () => {
  const s = shelf()
  s.state = { ...s.state, mode: 'daily', rotation: { id: group.id, from: saturday } }
  expect(selection(s, saturday)?.id).toBe('p08')
  expect(selection(s, shift(saturday, 1))?.id).toBe('mine-a')
  s.state = setWeek(s.state, next, 'series-p15')
  expect(selection(s, next)).toBe(art(15))
  expect(selection(s, shift(next, 7))).toBe(art(8))
  s.state = saveGroup(s.state, { ...group, name: '夏天', ids: moveMember(group.ids, 1, -1) })
  expect(weekPair(s, saturday)[0].name).toBe('夏天')
  expect(selection(s, saturday)?.id).toBe('mine-a')
  expect(moveMember(group.ids, 0, -1)).toBe(group.ids)
  expect(moveMember(group.ids, 2, 1)).toBe(group.ids)
})

it('keeps a skin preview temporary and falls back to fixed, album or automatic picks outside the week', () => {
  const s = shelf()
  s.skin = s.album[0]
  s.state = setWeek({ ...s.state, mode: 'fixed', fixed: 'p19' }, next, group.id)
  expect(selection(s, next)).toBe(art(8))
  expect(selection({ ...s, state: withSkin(s.state, next, true, true) }, next)).toBe(s.skin)
  expect(selection(s, shift(next, 7))).toBe(art(19))
  expect(selection(s, next)).toBe(art(8))
})

it('deletes only group references, and handles a missing or removed last photo safely', () => {
  const s = shelf()
  s.state = { ...setWeek(s.state, next, group.id), favorites: { 'mine-a': saturday }, choices: { [saturday]: 'mine-a' } }
  const removed = removeGroup(s.state, group.id)
  expect(removed).toMatchObject({ weeks: {}, groups: [], favorites: s.state.favorites, choices: s.state.choices })
  expect(forgetPhoto(s.state,'mine-a').groups?.[0].ids).toEqual(['p08','p10'])
  s.state = saveGroup(s.state, { ...group, ids: ['mine-a'] })
  s.available.delete('mine-a')
  expect(selection(s, next)).toBe(dailyArt(next))
  expect(forgetPhoto(s.state,'mine-a')).toMatchObject({ groups: [], weeks: {}, choices: {}, favorites: {} })
})

it('round trips locally and tolerates older or partially invalid data without dropping unrelated preferences', () => {
  const s = shelf()
  let stored = JSON.stringify({ ...emptyGallery, choices: { [saturday]: 'p15' } })
  vi.stubGlobal('localStorage', { getItem: () => stored, setItem: (_key:string, value:string) => { stored = value } })
  expect(loadGallery().choices[saturday]).toBe('p15')
  const state = setWeek(s.state, next, group.id)
  saveGallery(state)
  expect(loadGallery()).toMatchObject({ groups: [group], weeks: { [next]: group.id } })
  const damaged = { ...state, groups: [null, { name: '', ids: 1 }, group], weeks: { [saturday]: group.id, [next]: 5 } }
  expect(readGroups(damaged)).toMatchObject({ groups: [group], weeks: {} })
  expect(readGroups({ groups: [group], rotation: { id: group.id, from: '2026-02-30' } }).rotation).toBeUndefined()
  expect(readGroups(null)).toMatchObject({ groups: [], weeks: {} })
  expect(nameError('  ', [], [])).toBeTruthy()
  expect(nameError(' 小城七日 ', [], ['小城七日'])).toBeTruthy()
  expect(nameError(group.name, [group], [])).toBeTruthy()
  expect(nameError(group.name, [group], [], group.id)).toBe('')
})
