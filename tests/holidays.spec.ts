import { expect, it } from 'vitest'
import { daySchedule } from '../src/features/life/holidays'
import { shift } from '../src/features/plans/calendar'

it('marks the complete New Year break and only the published compensatory shifts', () => {
  for (const year of [2026, 2027]) {
    for (const d of ['01', '02', '03']) {
      expect(daySchedule(year + '-01-' + d)).toEqual({ mark: '休', description: '元旦放假' })
    }
  }
  expect(daySchedule('2026-01-04')?.mark).toBe('班')
  expect(daySchedule('2027-01-04')).toBeUndefined()
  expect(daySchedule('2027-02-14')).toEqual({ mark: '班', description: '春节调休上班' })
  expect(daySchedule('2027-01-31')?.mark).toBe('班')
  expect(daySchedule('2027-06-10')).toBeUndefined()
  expect(daySchedule('2026-12-26')).toBeUndefined()
  expect(daySchedule('2028-01-01')).toBeUndefined()
})

it.each([[2025, 28, 5], [2026, 33, 6], [2027, 29, 5]])('covers the %i notice across months', (year, off, work) => {
  const marks = Array.from({ length: 365 }, (_, i) => daySchedule(shift(year + '-01-01', i))?.mark)
  expect(marks.filter(mark => mark === '休')).toHaveLength(off)
  expect(marks.filter(mark => mark === '班')).toHaveLength(work)
})
