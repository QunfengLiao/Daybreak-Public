import { distance } from '../life/dates'
import { shift, weekOf } from '../plans/calendar'
import { chapter, dailyPhoto, type Print, type Shelf } from './gallery'
import { assignedSeries } from './groups'

export const shortDate = (day: string) => day.slice(5).replace('-', '/')
export const seriesId = (print: Print) => 'series-' + print.id

export function weekInfo(shelf: Shelf, day: string, second = false) {
  const { state, today, available, album, skin } = shelf
  const days = weekOf(day)
  const start = days[0]
  const offset = distance(weekOf(today)[0], start) / 7
  const label = offset === 0 ? '本周' : offset === 1 ? '下周' : offset === -1 ? '上周' :
    offset === 2 ? '下下周' : second ? '后一周' : '该周'
  const range = shortDate(start) + ' – ' + shortDate(days[6])
  const set = assignedSeries(shelf, start)
  const first = chapter(start)[0]
  const base = { days, start, label, range, once: !!set?.once, editable: offset >= 0 && start <= '2100-12-31' }
  if (set) return { ...base, name: set.series.name, id: set.series.id, cover: set.print }
  if (state.mode === 'online') {
    const photo = dailyPhoto(start)
    const cover = days.map(d => available.get(dailyPhoto(d).id)).find(Boolean)
    return { ...base, name: photo.chapter, id: photo.chapter, cover }
  }
  if (state.mode === 'album' && album.length) return { ...base, name: '我的相册', id: '我的相册', cover: album[0] }
  const fixed = state.mode === 'auto' ? skin : state.mode === 'fixed' && available.get(state.fixed || '')
  if (fixed) return { ...base, name: '固定图片', id: fixed.chapter, cover: fixed }
  return { ...base, name: first.chapter, id: seriesId(first), cover: first }
}

export type WeekInfo = ReturnType<typeof weekInfo>
export function weekPair(shelf: Shelf, day: string) {
  const current = weekInfo(shelf, day)
  const next = shift(current.start, 7)
  return next <= '2100-12-31' ? [current, weekInfo(shelf, next, true)] : [current]
}
