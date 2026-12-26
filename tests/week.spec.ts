import { describe, it, expect } from 'vitest'
import { summarizeWeek } from '../src/features/notebook/week'
import { summarize } from '../src/features/notebook/year'

const data = [
  { day: '2026-12-29', done: 1, plans: 1, words: 110 },
  { day: '2026-12-31', done: 1, plans: 3, words: 0 },
  { day: '2027-01-01', done: 2, plans: 3, words: 128 },
  { day: '2027-01-02', done: 0, plans: 0, words: 0, photo: true },
  { day: '2027-01-03', done: 0, plans: 7, words: 240 },
]
const sessions = [
  { label:'跨年', endedAt: new Date(2027, 0, 1, 0, 1).getTime(), elapsedMs: 600000 },
  { label:'第二段', endedAt: new Date(2027, 0, 1, 20).getTime(), elapsedMs: 300000 },
  { label:'未来', endedAt: new Date(2027, 0, 3, 12).getTime(), elapsedMs: 900000 },
]

describe('notebook review', () => {
  it('combines a week across years without including a future plan or pre-install days', () => {
    const { days, totals } = summarizeWeek('2027-01-02', '2026-12-30', '2027-01-02', data, sessions)
    expect(days).toHaveLength(7)
    expect(days[0].day).toBe('2026-12-28')
    expect(days[4]).toMatchObject({ day:'2027-01-01', ms:900000, words:128 })
    expect(days[6].available).toBe(false)
    expect(totals).toEqual({ done:3, plans:6, journals:2, ms:900000 })
  })
  it('counts a photo-only journal once, even when there is also a session', () => {
    const summary = summarize(2027, data, sessions)
    expect(summary.totals.days).toBe(3)
    expect(summary.totals.journals).toBe(3)
    expect(summary.totals.words).toBe(368)
  })
})
