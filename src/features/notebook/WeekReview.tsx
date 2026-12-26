import { useEffect, useMemo, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { yearActivity, type Activity } from '../../platform/notebook'
import { duration, type Session } from '../focus/timer'
import { localDate, shift, weekOf } from '../plans/calendar'
import { FolioDialog } from './FolioDialog'
import { summarizeWeek } from './week'
import './week.css'

type Props = {
  first: string
  today: string
  sessions: Session[]
  onVisit: (day: string, section: 'plans' | 'journal' | 'focus', period?: 'day' | 'week') => void
}
function shortDate(day: string) {
  const date = localDate(day)
  return (date.getMonth() + 1) + '月' + date.getDate() + '日'
}

export default function WeekReview({ onVisit, ...props }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <FolioDialog
      className="notebook week-dialog"
      title="周回顾"
      closeLabel="关闭周回顾"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="ghost" className="review-trigger" aria-label="周回顾" title="周回顾">
          <CalendarRange />
          <span className="tool-label">周回顾</span>
        </Button>
      }
    >
      <WeekDetails {...props} onVisit={(day, section, period) => {
        setOpen(false)
        onVisit(day, section, period)
      }} />
    </FolioDialog>
  )
}

function WeekDetails({ first, today, sessions, onVisit }: Props) {
  const [anchor, setAnchor] = useState(today)
  const [rows, setRows] = useState<Activity[]>()
  const [error, setError] = useState(false)
  const [version, setVersion] = useState(0)
  const { days, totals } = useMemo(
    () => summarizeWeek(anchor, first, today, rows ?? [], sessions),
    [anchor, first, today, rows, sessions],
  )
  const start = days[0].day
  const end = days[6].day
  const current = today <= end
  useEffect(() => {
    let cancelled = false
    const years = new Set(weekOf(anchor).filter((day) => day >= first && day <= today).map((d) => Number(d.slice(0, 4))))
    setRows(undefined)
    setError(false)
    void Promise.all([...years].map(yearActivity)).then(
      (entries) => { if (!cancelled) setRows(entries.flat()) },
      () => { if (!cancelled) setError(true) },
    )
    return () => { cancelled = true }
  }, [anchor, today, first, version])
  return (
    <section className="week-review" aria-label="本周回顾" aria-busy={!rows && !error}>
      <div className="folio-row">
        <Button variant="ghost" className="close" aria-label="回顾上一周"
          disabled={start <= first} onClick={() => setAnchor(shift(start, -7))}>
          <ChevronLeft />
        </Button>
        <h3>{shortDate(start)} — {shortDate(end)}</h3>
        <Button variant="ghost" className="close" aria-label="回顾下一周"
          disabled={current} onClick={() => setAnchor(shift(start, 7))}>
          <ChevronRight />
        </Button>
      </div>
      {error ? (
        <p role="alert">没有读到这周的记录。<Button variant="ghost" onClick={() => setVersion(version + 1)}>重试</Button></p>
      ) : !rows ? <p role="status">正在翻阅…</p> : (
        <>
          <dl className="year-totals">
            <div><dt>有记录</dt><dd>{days.filter((d) => d.ms || d.plans || d.journal).length} 天</dd></div>
            <div><dt>完成计划</dt><dd>{totals.done} / {totals.plans} 件</dd></div>
            <div><dt>专注时间</dt><dd><button className="weekly-summary-link" aria-label="查看本周专注统计"
              onClick={() => onVisit(current ? today : end, 'focus', 'week')}>{duration(totals.ms)}<ChevronRight /></button></dd></div>
            <div><dt>留下日记</dt><dd>{totals.journals} 篇</dd></div>
          </dl>
          <ol className="week-index">
            {days.map((d, i) => (
              <li key={d.day} data-current={d.day === today} data-available={d.available}>
                <time dateTime={d.day}>周{'一二三四五六日'[i]} <span>{d.day.slice(5).replace('-', '.')}</span></time>
                {d.available && d.plans
                  ? <button onClick={() => onVisit(d.day, 'plans')}>{d.done}/{d.plans} 件</button> : <span>—</span>}
                {d.ms
                  ? <button onClick={() => onVisit(d.day, 'focus')}>{duration(d.ms)}</button> : <span>—</span>}
                {d.journal
                  ? <button onClick={() => onVisit(d.day, 'journal')}>{d.words ? d.words + ' 字' : '照片'}</button>
                  : <span>—</span>}
              </li>
            ))}
          </ol>
          <div className="folio-row week-actions">
            <span>{current ? '统计到今天' : start.slice(0, 4) + ' 年'} · 点记录翻到那一页</span>
            <Button variant="ghost" onClick={() => current ? onVisit(today, 'journal') : setAnchor(today)}>
              {current ? '写点回顾' : '回到本周'}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
