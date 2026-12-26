import type { Activity } from '../../platform/notebook'
import type { Session } from '../focus/timer'
import { dayKey, weekOf } from '../plans/calendar'

// Match the history page: assign a session to the local day on which it ended.
// Do not present future plans or days before this notebook as missed goals.
export function summarizeWeek(
  anchor: string, first: string, today: string, activity: Activity[], sessions: Session[],
) {
  const times = new Map<string, number>()
  for (const session of sessions) {
    const date = dayKey(new Date(session.endedAt))
    times.set(date, (times.get(date) ?? 0) + session.elapsedMs)
  }
  const days = weekOf(anchor).map((day) => {
    const available = day >= first && day <= today
    const row = available ? activity.find((a) => a.day === day) : undefined
    const ms = available ? times.get(day) ?? 0 : 0
    const journal = !!(row?.words || row?.photo)
    return { day, available, ms, journal, plans: row?.plans ?? 0, done: row?.done ?? 0, words: row?.words ?? 0 }
  })
  const totals = days.reduce((total, d) => ({
    plans: total.plans + d.plans,
    done: total.done + d.done,
    ms: total.ms + d.ms,
    journals: total.journals + Number(d.journal),
  }), { plans: 0, done: 0, ms: 0, journals: 0 })
  return { days, totals }
}
