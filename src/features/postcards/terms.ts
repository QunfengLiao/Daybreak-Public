// Dates in UTC+8 from the Hong Kong Observatory Gregorian/lunar conversion tables.
// https://www.hko.gov.hk/tc/gts/time/calendar/text/files/T2027c.txt (substitute the year)
const dates: Record<number, number[]> = {
  2025: [5, 20, 3, 18, 5, 20, 4, 20, 5, 21, 5, 21, 7, 22, 7, 23, 7, 23, 8, 23, 7, 22, 7, 21],
  2026: [5, 20, 4, 18, 5, 20, 5, 20, 5, 21, 5, 21, 7, 23, 7, 23, 7, 23, 8, 23, 7, 22, 7, 22],
  2027: [5, 20, 4, 19, 6, 21, 5, 20, 6, 21, 6, 21, 7, 23, 8, 23, 8, 23, 8, 23, 7, 22, 7, 22],
  2028: [6, 20, 4, 19, 5, 20, 4, 19, 5, 20, 5, 21, 6, 22, 7, 22, 7, 22, 8, 23, 7, 22, 6, 21],
  2029: [5, 20, 3, 18, 5, 20, 4, 20, 5, 21, 5, 21, 7, 22, 7, 23, 7, 23, 8, 23, 7, 22, 7, 21],
  2030: [5, 20, 4, 18, 5, 20, 5, 20, 5, 21, 5, 21, 7, 23, 7, 23, 7, 23, 8, 23, 7, 22, 7, 22],
}
const names = '小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至'.split(' ')
const pictures = [42, 20, 36, 23, 17, 4, 18, 37, 11, 26, 15, 38, 39, 12, 19, 9, 16, 40, 24, 41, 28, 42, 20, 21]

export function solarTerm(day: string) {
  const row = dates[Number(day.slice(0, 4))]
  if (!row) return
  const i = 2 * (Number(day.slice(5, 7)) - 1) + (Number(day.slice(8)) > 14 ? 1 : 0)
  if (row[i] === Number(day.slice(8))) return { name: names[i], number: pictures[i] }
}
