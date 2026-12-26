import { it, expect } from 'vitest'
import { occurrence, upcoming, reminders, reminderStart, describe, lifeRows, updateOccasion, type Occasion, type Anniversary, type Life } from '../src/features/life/dates'
import { festival, lunarDate, lunarLabel, months } from '../src/features/life/lunar'
import { shift } from '../src/features/plans/calendar'

const lunar:Anniversary = { calendar:'lunar', month:1, day:1, leap:false }
const birthday:Occasion = { id:'1', title:'生日', mode:'birthday', date:'', repeat:lunar, remind:3 }

it('only a manual star outranks proximity without changing reminders or the original list', () => {
  const today = '2026-12-26'
  const trip: Occasion = { id:'2', title:'启程', mode:'until', date:today, remind:0 }
  const book: Life = { kind:'life', events:[birthday, trip] }
  expect(lifeRows(book, today)[0].event.id).toBe(trip.id)
  const marked = updateOccasion(book, birthday, false, true)
  expect(lifeRows(marked, today)[0].event.id).toBe(birthday.id)
  expect(reminders(marked.events, today)).toEqual(reminders(book.events, today))
  expect(book.important).toBeUndefined()
  expect(book.events).toEqual([birthday, trip])
  const edited = updateOccasion(marked, { ...birthday, title: '生日聚会' }, false)
  expect(edited.important).toBe(birthday.id)
  expect(updateOccasion(edited, trip, true).important).toBe(birthday.id)
  const swapped = updateOccasion(edited, trip, false, true)
  expect(swapped.important).toBe(trip.id)
  expect(swapped.events[1]).toEqual(edited.events[0])
  expect(updateOccasion(swapped, trip, false, false).important).toBeUndefined()
  const removed = updateOccasion(swapped, trip, true, true)
  expect(removed.important).toBeUndefined()
  expect(removed.events).toEqual([edited.events[0]])
})

it('previews the same date the notebook will actually show a reminder', () => {
  expect(reminderStart(birthday, '2026-12-26')).toBe('2027-02-03')
  expect(reminders([birthday], '2027-02-02')).toHaveLength(0)
  expect(reminders([birthday], '2027-02-03')).toHaveLength(1)
  expect(reminderStart(birthday, '2027-02-05')).toBe('2027-02-05')
  expect(reminderStart({ ...birthday, remind: 0 }, '2027-02-04')).toBe('2027-02-06')
  expect(reminderStart({ ...birthday, remind: -1 }, '2027-02-06')).toBeUndefined()
  const together: Occasion = { id:'2', title:'纪念日', mode:'together', date:'2019-01-02', remind:7 }
  expect(reminderStart(together, '2026-12-15')).toBe('2026-12-26')
  expect(reminderStart({ ...together, mode:'since' }, '2026-12-15')).toBeUndefined()
})

it('roundtrips every lunar month boundary including leap months', () => {
  for (let year=1900; year<=2100; year++) {
    const all = months(year)
    for (const [i,m] of all.entries()) {
      expect(shift(m.start, m.length)).toBe((all[i+1] ?? months(year+1)[0]).start)
      expect(lunarDate(m.start)).toMatchObject({ year, month:m.month, leap:m.leap, day:1 })
    }
  }
})
it('matches HKO new year and leap sixth month and keeps the original annual rule', () => {
  expect(occurrence(lunar,2027)).toBe('2027-02-06')
  expect(festival('2027-02-05')).toBe('除夕')
  expect(festival('2027-02-06')).toBe('春节')
  const leap = {...lunar,month:6,leap:true}
  expect(occurrence(leap,2025)).toBe('2025-07-25')
  expect(lunarLabel(lunarDate('2025-07-25')!)).toBe('闰六月初一')
  expect(occurrence(leap,2026)).toBe(occurrence({...leap,leap:false},2026))
  expect(upcoming({...lunar,month:12,day:30}, '2027-01-12')?.key).toBe('2027-02-05')
  expect(upcoming(lunar, '2027-02-07')?.key).toBe('2028-01-26')
})
it('uses opt-in year for age and keeps birthdays private when reminders are off', () => {
  expect(describe(birthday,'2027-02-05').milestone).toBe('')
  expect(reminders([birthday],'2027-02-03')[0]?.days).toBe(3)
  expect(reminders([birthday],'2027-02-02')).toHaveLength(0)
  expect(reminders([{...birthday,remind:-1}],'2027-02-06')).toHaveLength(0)
  const known = { ...birthday, repeat:{ ...lunar, year:2007 } }
  expect(describe(known,'2027-02-06').milestone).toBe('20 岁生日')
  const us:Occasion = {id:'2',title:'在一起',date:'2024-02-29',mode:'together'}
  expect(reminders([us],'2027-02-28')[0]?.milestone).toBe('3 周年')
  expect(describe(us,'2024-03-01').days).toBe(-1)
})
