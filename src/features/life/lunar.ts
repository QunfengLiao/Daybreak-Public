import { shift } from '../plans/calendar'
import { yearCodes } from './yearCodes'

export const lunarMonths = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月']
export const lunarDay = (n:number) => n === 10 ? '初十' : n === 20 ? '二十' : n === 30 ? '三十' :
  ['初','十','廿'][Math.floor(n / 10)] + '一二三四五六七八九'[(n-1) % 10]

interface Month { year:number; month:number; leap:boolean; start:string; length:number }
const years = new Map<number, Month[]>()
export function months(year:number) {
  const hit = years.get(year)
  if (hit) return hit
  const code = yearCodes[year - 1899]
  if (!code) return []
  const leap = (code >> 13) & 15
  let start = shift(year + '-01-01', code >> 17)
  const list: Month[] = []
  for (let i=0; i < (leap ? 13 : 12); i++) {
    const month = leap && i >= leap ? i : i+1
    const length = 29 + ((code >> i) & 1)
    list.push({ year, month, leap: !!leap && i === leap, start, length })
    start = shift(start, length)
  }
  years.set(year, list)
  return list
}
export function lunarDate(key:string) {
  const year = Number(key.slice(0,4))
  for (const y of [year - 1, year]) {
    for (const m of months(y)) {
      const offset = (Date.parse(key) - Date.parse(m.start)) / 86400000
      if (offset >= 0 && offset < m.length) return { ...m, day:offset + 1 }
    }
  }
}
export function lunarLabel(d:{ month:number; day:number; leap:boolean }) {
  return (d.leap ? '闰' : '') + lunarMonths[d.month - 1] + lunarDay(d.day)
}

export function festival(key:string) {
  const solar:Record<string,string> = { '01-01':'元旦', '02-14':'情人节', '05-01':'劳动节', '06-01':'儿童节', '10-01':'国庆节', '12-25':'圣诞节' }
  const lunar:Record<string,string> = { '1-1':'春节', '1-15':'元宵节', '5-5':'端午节', '7-7':'七夕', '8-15':'中秋节', '9-9':'重阳节', '12-8':'腊八节' }
  const d = lunarDate(key)
  const traditional = d && !d.leap ? (d.month === 12 && d.day === d.length ? '除夕' : lunar[d.month + '-' + d.day]) : ''
  return [traditional, solar[key.slice(5)]].filter(Boolean).join(' · ')
}
