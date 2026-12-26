// Calendar keys belong to the local day. Never derive them from a UTC timestamp.
export function dayKey(date: Date) {
  const pad = (v: number) => String(v).padStart(2, '0')
  return [String(date.getFullYear()).padStart(4, '0'), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}

export const localDate = (day: string) => new Date(day + 'T12:00:00')

export function shift(day: string, count: number) {
  const date = localDate(day)
  date.setDate(date.getDate() + count)
  return dayKey(date)
}

export function weekOf(day: string) {
  const start = (localDate(day).getDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => shift(day, i - start))
}

// ISO calendar days, independent of local daylight saving changes.
export function pageNumber(first:string, day:string) {
  return 1 + (Date.parse(day)-Date.parse(first))/86_400_000
}
