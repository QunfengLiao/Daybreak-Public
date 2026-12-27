import { useEffect, useState } from 'react'
import { Bookplate } from '../../components/Bookplate'
import { schedule } from '../../platform/schedule'
import { pageNumber } from '../plans/calendar'
import type { Skin } from '../skins/appearance'
import { scopeLabel, yearOf, type Schedule } from './model'
import { PeriodBar } from './PeriodBar'
import { PlanningContext, usePlanning } from './useSchedule'
import { WeekSpread } from './WeekSpread'
import { MonthSpread, YearSpread } from './Goals'
import './schedule.css'

export function ScheduleSpread({ day, skin, dark, preview = false }: {
  day: string; skin: Skin; dark: boolean; preview?: boolean
}) {
  const book = usePlanning()
  const { first, period } = book
  const year = yearOf(day)
  const [under, setUnder] = useState<Schedule>()
  useEffect(() => {
    if (!preview || book.data?.year === year) return
    let live = true
    void schedule.read(year, period === 'year').then(value => { if (live) setUnder(value) }, () => {})
    return () => { live = false }
  }, [year, preview, period, book.data?.year])
  const data = book.data?.year === year ? book.data : under?.year === year ? under : undefined
  const view = preview ? { ...book, day, data } : book
  return (
    <PlanningContext.Provider value={view}>
      <section className={'spread schedule-spread schedule-' + period} aria-label={scopeLabel[period] + '计划'}
        data-layout={period === 'week' ? book.layout : undefined} aria-busy={!data && !book.error}>
        {!data ? <div className="leaf schedule-wait">
          <PeriodBar period={period} />
          {book.error ? <p role="alert">{book.error}</p> : <span role="status">正在翻阅…</span>}
        </div> : period === 'week' ? <WeekSpread data={data} />
          : period === 'month' ? <MonthSpread data={data} /> : <YearSpread data={data} />}
        <div className="sea-border" aria-hidden>
          <Bookplate skin={skin} dark={dark} date={day} page={pageNumber(first, day)} />
        </div>
      </section>
    </PlanningContext.Provider>
  )
}
