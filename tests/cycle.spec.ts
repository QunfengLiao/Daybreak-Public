import { it, expect } from 'vitest'
import { duration, monthDays, onDay, problem, reminderAfter, revise, type Entry } from '../src/features/life/cycle'

const today = '2024-03-08'
const last = { start: '2024-02-27', end: '2024-03-01' }
const opened = { original: '', start: today, end: '' }

it('counts both endpoints across a leap day or a year boundary', () => {
  expect(duration(last, today)).toBe(4)
  expect(duration({ start: '2023-12-31', end: '2024-01-01' }, today)).toBe(2)
  const feb = monthDays('2024-02-01')
  expect(feb.leading).toBe(3)
  expect(feb.days.at(-1)).toBe('2024-02-29')
  expect(monthDays('2100-02-01').days).toHaveLength(28)
  expect(onDay([last], '2024-02-29')).toBe(last)
  expect(onDay([last], '2024-03-01')).toBe(last)
  expect(onDay([last], '2024-03-02')).toBeUndefined()
})

it('opens and closes today without duplicating or mutating earlier dates', () => {
  const entries = revise([last], opened)
  expect(entries[0].end).toBeNull()
  expect(duration(entries[0], today)).toBe(1)
  const finish = { ...opened, original: today, end: today }
  expect(problem(finish, entries, today)).toBe('')
  const closed = revise(entries, finish)
  expect(closed).toEqual([{ start: today, end: today }, last])
  expect(revise(closed, finish, true)).toEqual([last])
  expect(entries[0].end).toBeNull()
})

it('accepts historical gaps and a corrected range but rejects overlapping or simultaneous open entries', () => {
  const entries: Entry[] = [{ start: '2024-03-05', end: null }, last]
  const between = { original: '', start: '2024-03-02', end: '2024-03-04' }
  expect(problem(between, entries, today)).toBe('')
  expect(revise(entries, between).map((e) => e.start)).toEqual(['2024-03-05', '2024-03-02', '2024-02-27'])
  expect(problem({ ...between, original: last.start, start: '2024-02-25' }, entries, today)).toBe('')
  for (const change of [
    opened,
    { ...between, start: last.end },
    { ...between, end: '2024-03-05' },
    { ...between, end: '' },
  ]) {
    expect(problem(change, entries, today)).toContain('已有记录')
  }
})

it('rejects impossible dates, reversed ranges and future entries', () => {
  for (const start of ['', '1899-12-31', '2023-02-29', '2024-03-09']) {
    expect(problem({ ...opened, start }, [], today)).toBeTruthy()
  }
  for (const end of ['2024-03-07', '2024-03-09']) {
    expect(problem({ ...opened, end }, [], today)).toBeTruthy()
  }
})

it('converts a user-entered interval to a single reminder within the supported calendar', () => {
  expect(reminderAfter('2024-02-28', '2')).toBe('2024-03-01')
  expect(reminderAfter('2100-12-30', '1')).toBe('2100-12-31')
  expect(reminderAfter('2100-12-30', '2')).toBe('')
  for (const days of ['', '-1', '0', '1.5', '1e2', '100000']) expect(reminderAfter(today, days)).toBe('')
})
