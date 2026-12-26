import { dayKey } from '../plans/calendar'
import type { Activity } from '../../platform/notebook'
import type { Session } from '../focus/timer'

export function summarize(year:number, entries:Activity[], sessions:Session[]) {
  const months = Array.from({length:12}, (_,i) => ({
    month:i+1, days:new Set<number>(), plans:0, done:0, words:0, journals:0, ms:0,
    length:new Date(year,i+1,0).getDate(),
  }))
  for (const row of entries) {
    if (!row.day.startsWith(year+'-') || (!row.plans && !row.words && !row.photo)) continue
    const month=months[Number(row.day.slice(5,7))-1]
    month.days.add(Number(row.day.slice(-2)))
    month.plans += row.plans
    month.done += row.done
    month.words += row.words
    if (row.words || row.photo) month.journals++
  }
  for (const session of sessions) {
    const date=new Date(session.endedAt)
    if (!dayKey(date).startsWith(year+'-')) continue
    const month=months[date.getMonth()]
    month.days.add(date.getDate())
    month.ms+=session.elapsedMs
  }
  const totals=months.reduce((sum,m)=>({
    days:sum.days+m.days.size,done:sum.done+m.done,ms:sum.ms+m.ms,journals:sum.journals+m.journals,words:sum.words+m.words,
  }),{days:0,done:0,ms:0,journals:0,words:0})
  return {months,totals}
}
