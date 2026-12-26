import { describe, expect, it } from 'vitest'
import { describe as describeDate, distance, validDay, type Occasion } from '../src/features/life/dates'
import { remaining, finish, displayTime, type Focus } from '../src/features/focus/timer'

describe('calendar events', () => {
  const birthday: Occasion = { id: '1', mode: 'annual', date: '2000-02-29', title: '生日' }
  it('uses the last day of February in short years and returns to leap day', () => {
    expect(describeDate(birthday, '2026-02-28').days).toBe(0)
    expect(describeDate(birthday, '2027-03-01').target).toBe('2028-02-29')
    expect(describeDate({ ...birthday, date:'2030-09-02' }, '2027-01-01').target).toBe('2030-09-02')
    expect(validDay('2025-02-29')).toBe(false)
  })
  it('uses calendar days across clock changes and keeps overdue countdowns', () => {
    expect(distance('2026-03-07', '2026-03-09')).toBe(2)
    expect(describeDate({ ...birthday, mode:'until' }, '2000-03-01').prefix).toBe('已过')
    expect(describeDate({ ...birthday, mode:'since' }, '2000-03-01').days).toBe(-1)
  })
})

describe('focus timekeeping', () => {
  const timer = { label: '阅读', remainingMs: 60_000, resumedAt: 1000 }
  const focus: Focus = { kind: 'focus', active: timer, minutes: 1, sound: false, records: [] }
  it('calculates from timestamps and never counts paused time', () => {
    expect(remaining(timer, 500)).toBe(60_000)
    const paused = { ...timer, remainingMs: remaining(timer, 11_000), resumedAt: null }
    expect(remaining(paused, 100_000)).toBe(50_000)
    expect(finish({ ...focus, active: paused }, 100_000).records[0]?.elapsedMs).toBe(10_000)
    expect(displayTime(1)).toBe('00:01')
    expect(displayTime(3600000)).toBe('60:00')
  })
  it('after sleep or reopening, logs a single completed session at the deadline', () => {
    const done = finish(focus, 90_000)
    expect(done.records).toEqual([{label:'阅读', endedAt:61_000, elapsedMs:60_000}])
    expect(finish(done, 100_000).records).toHaveLength(1)
  })
})
