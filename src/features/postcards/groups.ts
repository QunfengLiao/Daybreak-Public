import { distance } from '../life/dates'
import { dayKey, localDate, weekOf } from '../plans/calendar'
import type { Gallery, Print, Shelf } from './gallery'

export type PrintGroup = { id: string; name: string; ids: string[] }
export type GroupSettings = {
  groups?: PrintGroup[]
  weeks?: Record<string, string>
  rotation?: { id: string; from: string }
}
export type Series = { id: string; name: string; prints: Print[] }

const validDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && dayKey(localDate(v)) === v
const ownId = (v: unknown): v is string => typeof v === 'string' && /^group-[\da-f-]{36}$/.test(v)
const nameKey = (name: string) => name.trim().normalize('NFKC').toLowerCase()

export function nameError(name: string, groups: PrintGroup[], reserved: string[], editing?: string) {
  const clean = nameKey(name)
  if (!clean) return '请写一个分组名称'
  if (name.trim().length > 24) return '名称请控制在 24 个字符内'
  if (reserved.some(n => nameKey(n) === clean) ||
    groups.some(g => g.id !== editing && nameKey(g.name) === clean)) return '这个名字已经在用，换一个试试'
  return ''
}

// Validate the optional extension separately. A broken group should not erase
// the user's earlier favourites, history, or an older v1 daily selection.
export function readGroups(raw: unknown): GroupSettings {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof GroupSettings, unknown>>
  const groups: PrintGroup[] = []
  for (const g of Array.isArray(data.groups) ? data.groups : []) {
    if (!ownId(g?.id) || groups.some(item => item.id === g.id) || !Array.isArray(g.ids) ||
      typeof g.name !== 'string' || nameError(g.name, groups, [])) continue
    const ids = g.ids.filter((id: unknown) => typeof id === 'string' && id.length > 0 && id.length <= 100 && id !== 'skin')
    if (ids.length) groups.push({ id: g.id, name: g.name.trim(), ids: [...new Set<string>(ids)] })
  }
  const weeks: Record<string, string> = {}
  const found = (id: string) => groups.some(g => g.id === id)
  for (const [start, id] of Object.entries(data.weeks ?? {})) {
    if (validDate(start) && localDate(start).getDay() === 1 && typeof id === 'string' &&
      (/^series-p\d{2}$/.test(id) || found(id))) weeks[start] = id
  }
  const r = data.rotation
  const rotation = r && typeof r === 'object' && 'id' in r && 'from' in r && ownId(r.id) && found(r.id) && validDate(r.from)
    ? { id: r.id, from: r.from } : undefined
  return { groups, weeks, rotation }
}

export function saveGroup(state: Gallery, group: PrintGroup): Gallery {
  const groups = state.groups || []
  const next = { ...group, name: group.name.trim(), ids: [...new Set(group.ids)] }
  return { ...state, groups: groups.some(g => g.id === next.id)
    ? groups.map(g => g.id === next.id ? next : g) : [...groups, next] }
}

export function removeGroup(state: Gallery, id: string): Gallery {
  return {
    ...state,
    groups: state.groups?.filter(g => g.id !== id),
    weeks: Object.fromEntries(Object.entries(state.weeks || {}).filter(([, group]) => group !== id)),
    rotation: state.rotation?.id === id ? undefined : state.rotation,
  }
}

export function removeMember(state: Gallery, id: string) {
  if (!state.groups?.some(g => g.ids.includes(id))) return state
  const groups = state.groups.map(g => ({ ...g, ids: g.ids.filter(member => member !== id) }))
  return groups.filter(g => !g.ids.length).reduce<Gallery>((next, g) => removeGroup(next, g.id), { ...state, groups })
}

export function setWeek(state: Gallery, day: string, id?: string): Gallery {
  const start = weekOf(day)[0]
  const weeks = { ...state.weeks }
  if (id) weeks[start] = id
  else delete weeks[start]
  const replaceSkin = id && state.skinRule && weekOf(state.skinRule)[0] === start
  return { ...state, weeks, skinRule: replaceSkin ? undefined : state.skinRule }
}

export function moveMember(ids: string[], index: number, step: -1 | 1) {
  const next = index + step
  if (!ids[index] || !ids[next]) return ids
  const result = [...ids]
  result.splice(next, 0, ...result.splice(index, 1))
  return result
}

export function seriesFor(shelf: Shelf, id: string): Series | undefined {
  if (id.startsWith('series-')) {
    const first = shelf.available.get(id.slice(7))
    if (!first || !/^p\d{2}$/.test(first.id)) return
    const prints = Array.from(shelf.available.values()).filter(p => p.chapter === first.chapter)
    return { id, name: first.chapter, prints }
  }
  const group = shelf.state.groups?.find(g => g.id === id)
  if (!group) return
  const prints = group.ids.map(member => shelf.available.get(member)).filter((p): p is Print => !!p)
  if (prints.length) return { id, name: group.name, prints }
}

// Week assignments are Monday-based exceptions. A continuous personal rotation
// resumes on its original calendar after an exception, never using randomness.
export function assignedSeries(shelf: Shelf, day: string) {
  const { weeks, rotation, mode } = shelf.state
  if (!weeks && !rotation) return
  const monday = weekOf(day)[0]
  const once = weeks?.[monday] && seriesFor(shelf, weeks[monday])
  const series = once || (mode === 'daily' && rotation && seriesFor(shelf, rotation.id))
  if (!series) return
  const count = series.prints.length
  const offset = distance(once ? monday : rotation!.from, day)
  const print = series.prints[((offset % count) + count) % count]
  return { series, print, once: !!once }
}
