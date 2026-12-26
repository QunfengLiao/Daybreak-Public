import { describe, distance, type Occasion } from '../life/dates'
import { festival } from '../life/lunar'
import { shift } from '../plans/calendar'
import type { Photo } from '../skins/appearance'
import { solarTerm } from './terms'
import { assignedSeries, removeMember, type GroupSettings } from './groups'
import editions from './editions.json'
import photography from './photography.json'
import beacon from '../../assets/beacon.svg'
import ridge from '../../assets/ridge.svg'
import lake from '../../assets/lake.svg'

export type Print = {
  id: string
  title: string
  chapter: string
  caption: string
  src: string
  author?: string
  source?: string
  personal?: boolean
  position?: Photo
}

export type Gallery = GroupSettings & {
  mode: 'auto' | 'daily' | 'online' | 'album' | 'fixed'
  showDailyLine?: boolean
  fixed?: string
  // A skin can temporarily take over today's picture. Keep the underlying
  // rotation and per-day selections for when that skin is turned off.
  skinRule?: string | false
  // A deliberate choice and a visited date have different precedence.
  choices: Record<string, string>
  history: Record<string, string>
  favorites: Record<string, string>
}

export const emptyGallery: Gallery = { mode: 'auto', choices: {}, history: {}, favorites: {} }

export function withSkin(state: Gallery, today: string, active: boolean, preview = false): Gallery {
  if (!active || (!preview && state.skinRule === false)) return state
  const replaceToday = preview || state.skinRule === today
  return {
    ...state,
    mode: 'auto',
    // A temporary preview must also work on a week with an explicit series.
    weeks: preview ? undefined : state.weeks,
    choices: replaceToday ? { ...state.choices, [today]: '' } : state.choices,
  }
}

export const drawings: Print[] = editions.map(item => ({ ...item, src: import.meta.env.BASE_URL + 'postcards/' + item.id + '.webp' }))
export const classic: Print[] = [
  { title: '海岬晨光', src: beacon }, { title: '雪山小屋', src: ridge }, { title: '湖畔星夜', src: lake },
].map((p, i) => ({ ...p, chapter: '初版风景', caption: '', id: 'landscape-' + i }))

export const weekly = drawings.filter(p => p.chapter !== '特别邮戳')
export const specials = drawings.slice(weekly.length)
export const art = (number: number) => drawings[number - 1]
export const photoIndex = new Map(photography.map(p => [p.id, p]))
const epoch = '2026-12-21' // Monday; never use a UTC instant or the computer's install date as a seed.
const index = (day: string, count: number) => ((distance(epoch, day) % count) + count) % count
export const dailyPhoto = (day: string) => photography[index(day, photography.length)]
export const nextPhotos = (day: string) => Array.from({ length: 7 }, (_, i) => dailyPhoto(shift(day, i)))
export function chapter(day: string) {
  const start = Math.floor(index(day, weekly.length) / 7) * 7
  return weekly.slice(start, start + 7)
}

const celebration: Record<string, number> = {
  元旦: 48, 除夕: 45, 春节: 45, 元宵节: 14, 情人节: 44, 七夕: 44, 端午节: 38,
  中秋节: 46, 重阳节: 15, 腊八节: 28, 儿童节: 6, 劳动节: 1, 国庆节: 7, 圣诞节: 47,
}
export function dailyPick(day: string, events: Occasion[] = []): { print: Print; reason?: string } {
  // Only a local match; do not put a person's name or date in the public illustration.
  if (events.some(e => e.mode === 'birthday' && describe(e, day).days === 0)) return { print: art(43), reason: '特别日' }
  if (events.some(e => e.mode === 'annual' && describe(e, day).days === 0)) return { print: art(44), reason: '特别日' }
  const holiday = festival(day).split(' · ')[0]
  if (celebration[holiday]) return { print: art(celebration[holiday]), reason: holiday }
  const term = solarTerm(day)
  return term ? { print: art(term.number), reason: term.name } : { print: weekly[index(day, weekly.length)] }
}

export function dailyArt(day: string, events: Occasion[] = []) {
  return dailyPick(day, events).print
}

export type Shelf = {
  state: Gallery
  today: string
  events: Occasion[]
  skin: Print | null
  album: Print[]
  available: Map<string, Print>
}

export function scheduledId(shelf: Shelf, day: string) {
  const { state, album, skin } = shelf
  if (state.mode === 'auto' && skin && state.skinRule === day) return skin.id
  const assigned = assignedSeries(shelf, day)
  if (assigned) return assigned.print.id
  if (state.mode === 'fixed' && state.fixed) return state.fixed
  if (state.mode === 'online') return dailyPhoto(day).id
  if (state.mode === 'album' && album.length) return album[index(day, album.length)].id
  if (state.mode === 'auto' && skin) return skin.id
  return dailyArt(day, shelf.events).id
}

// Start at the chosen date, not IndexedDB completion order. Fill any gaps
// from the rest of the cached photography catalog, never a different source.
function photoRoll(shelf: Shelf, day: string) {
  const start = index(day, photography.length)
  const photos: Print[] = []
  for (let i = 0; i < photography.length && photos.length < 7; i++) {
    const photo = shelf.available.get(photography[(start + i) % photography.length].id)
    if (photo) photos.push(photo)
  }
  return photos
}

export function selection(shelf: Shelf, day: string, legacy?: string | null): Print | null {
  const { state, today, available } = shelf
  const chosen = state.choices[day] ?? legacy
  const manual = chosen && (available.get(chosen) || classic.find(c => c.title === chosen)
    || (chosen === '我的照片' ? shelf.skin : undefined))
  if (manual) return manual
  const previous = day < today && available.get(state.history[day])
  const scheduled = previous || available.get(scheduledId(shelf, day))
  if (scheduled) return scheduled
  if (state.mode === 'online') return photoRoll(shelf, day)[0] ?? null
  return dailyArt(day, shelf.events)
}

export function photoNote(shelf: Shelf, day: string, print: Print | null, legacy?: string | null) {
  const { state, today } = shelf
  if (!print || state.mode !== 'online' || assignedSeries(shelf, day) || print.id === dailyPhoto(day).id) return
  const choice = state.choices[day] ?? legacy
  if (choice === print.id || choice === print.title) return 'chosen'
  if (day < today && print.id === state.history[day]) return 'archive'
  return 'cached'
}

export function unique(prints: (Print | null | undefined)[]) {
  const ids = new Set<string>()
  return prints.filter((p): p is Print => {
    if (!p || ids.has(p.id)) return false
    ids.add(p.id)
    return true
  })
}

export function reel(shelf: Shelf, day: string, current: Print | null) {
  const { available, skin, album, state } = shelf
  const assigned = assignedSeries(shelf, day)
  if (assigned) {
    const { prints } = assigned.series
    const at = prints.indexOf(assigned.print)
    // Flip through the scheduled collection in order, starting on today's print.
    return unique([...prints.slice(at), ...prints.slice(0, at), current])
  }
  // A manually chosen or archived image can still be shown on its own
  // day. Once the user moves off it, it drops out of the photographic roll.
  if (state.mode === 'online') return unique([...photoRoll(shelf, day), current])
  const daily = dailyArt(day, shelf.events)
  const first = available.get(scheduledId(shelf, day)) || daily
  const series = state.mode === 'album' ? album : chapter(day)
  return unique([first, ...series, daily, skin, ...classic, current])
}

export function forgetPhoto(state: Gallery, id: string): Gallery {
  const without = (items: Record<string, string>) => Object.fromEntries(Object.entries(items).filter(([, v]) => v !== id))
  const favorites = { ...state.favorites }
  delete favorites[id]
  return {
    ...removeMember(state, id), favorites, choices: without(state.choices), history: without(state.history),
    ...(state.fixed === id ? { fixed: undefined, mode: 'daily' as const } : {}),
  }
}
