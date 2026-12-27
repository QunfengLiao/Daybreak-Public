import { useEffect, useState, type ReactNode } from 'react'
import { Bookplate } from '../../components/Bookplate'
import { schedule } from '../../platform/schedule'
import { pageNumber } from '../plans/calendar'
import type { Skin } from '../skins/appearance'
import { scopeLabel, yearOf, type Period, type Schedule } from './model'
import { PeriodBar } from './PeriodBar'
import { PlanningContext, usePlanning } from './useSchedule'
import { WeekSpread } from './WeekSpread'
import { MonthSpread, YearSpread } from './Goals'
import './schedule.css'

export function ScheduleSpread({ day, period, skin, dark, preview = false, children }: {
  day: string; period: Period; skin: Skin; dark: boolean; preview?: boolean; children: ReactNode
}) {
  const book = usePlanning()
  const { first } = book
  const daily = period === 'day'
  const year = yearOf(day)
  const [under, setUnder] = useState<Schedule>()
  useEffect(() => {
    if (!preview || period === 'day' || book.data?.year === year) return
    let live = true
    void schedule.read(year, period === 'year').then(value => { if (live) setUnder(value) }, () => {})
    return () => { live = false }
  }, [year, preview, period, book.data?.year])
  const data = book.data?.year === year ? book.data : under?.year === year ? under : undefined
  const view = preview ? { ...book, day, period, data } : book
  const annual = data ?? (book.yearPreview?.year === year ? book.yearPreview : undefined)

  function pages() {
    if (daily) return children
    if (period === 'year' && annual) return <YearSpread data={annual} />
    if (!data) return (
      <div className="leaf schedule-wait">
        {book.error ? <p role="alert">{book.error}</p> : <span role="status">正在翻阅…</span>}
      </div>
    )
    return period === 'week' ? <WeekSpread data={data} /> : <MonthSpread data={data} />
  }

  return (
    <PlanningContext.Provider value={view}>
      <section className={'spread plan-spread ' + (daily ? 'day-plans' : 'schedule-spread schedule-' + period)}
        aria-label={daily ? '计划' : scopeLabel[period] + '计划'}
        data-layout={period === 'week' ? book.layout : undefined} aria-busy={!daily && !data && !book.error}>
        <PeriodBar />
        {pages()}
        <div className="sea-border" aria-hidden>
          <Bookplate skin={skin} dark={dark} date={day} page={pageNumber(first, day)} />
        </div>
      </section>
    </PlanningContext.Provider>
  )
}
