import { useMemo, useState } from 'react'
import { ArrowUpRight, BookMarked, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { Bookplate } from '../../components/Bookplate'
import { yearActivity, type Activity } from '../../platform/notebook'
import { duration, type Session } from '../focus/timer'
import type { Skin } from '../skins/appearance'
import { FolioDialog } from './FolioDialog'
import { summarize } from './year'

type Props = {
  today: string
  sessions: Session[]
  skin: Skin
  dark: boolean
  first: string
  onVisit: (day: string, section: 'plans' | 'focus' | 'journal') => void
}

// Kept for a future year-end release. The everyday toolbar does not mount it.
export default function YearReview({ today, first, sessions, skin, dark, onVisit }: Props) {
  const [open, setOpen] = useState(false)
  const current = Number(today.slice(0, 4))
  const start = Number(first.slice(0, 4))
  const [year, setYear] = useState(current)
  const [month, setMonth] = useState(Number(today.slice(5, 7)))
  const [rows, setRows] = useState<Activity[]>([])
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const { months, totals } = useMemo(() => summarize(year, rows, sessions), [year, rows, sessions])
  const firstMonth = Number(first.slice(5, 7))
  const visibleMonths = year === start ? months.slice(firstMonth - 1) : months
  const selected = months[month - 1]
  const days = Array.from(selected.days).sort((a, b) => a - b)

  async function readYear(next: number) {
    setStatus('')
    setPending(true)
    setYear(next)
    setRows([])
    try {
      const result = await yearActivity(next)
      const list = summarize(next, result, sessions).months
      const fallback =
        next === current ? Number(today.slice(5, 7)) : next === start ? Number(first.slice(5, 7)) : 1
      setMonth(list[month - 1].days.size ? month : (list.find((m) => m.days.size)?.month ?? fallback))
      setRows(result)
    } catch {
      setStatus('无法读取年度记录，请重试。')
    } finally {
      setPending(false)
    }
  }

  function visit(day: number) {
    const key = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-')
    const row = rows.find((r) => r.day === key)
    setOpen(false)
    onVisit(key, row?.plans ? 'plans' : row?.words || row?.photo ? 'journal' : 'focus')
  }

  return (
    <FolioDialog
      className="notebook"
      title="年度手帐"
      closeLabel="关闭年度手帐"
      pending={pending}
      trigger={
        <Button variant="ghost" aria-label="年度手帐" title="年度手帐">
          <BookMarked />
          <span className="tool-label">年度手帐</span>
        </Button>
      }
      open={open}
      onOpenChange={(show) => {
        setOpen(show)
        if (show) void readYear(year)
      }}
    >
      {status && (
        <p role="status" className="folio-status">
          {status}
          <Button variant="ghost" onClick={() => readYear(year)}>重试</Button>
        </p>
      )}
      <section aria-busy={pending} className="year-sheet">
        <div className="folio-row">
          <Button
            variant="ghost"
            className="close"
            aria-label="上一年"
            disabled={pending || year <= start}
            onClick={() => readYear(year - 1)}
          >
            <ChevronLeft />
          </Button>
          <h3>
            <strong>{year}</strong> <span>{pending ? '读取中…' : totals.days + ' 天有记录'}</span>
          </h3>
          <Button
            variant="ghost"
            className="close"
            aria-label="下一年"
            disabled={pending || year >= current}
            onClick={() => readYear(year + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="year-print" aria-hidden>
          <Bookplate skin={skin} dark={dark} date={String(year)} />
        </div>
        <dl className="year-totals">
          <div>
            <dt>完成计划</dt>
            <dd>{totals.done} 件</dd>
          </div>
          <div>
            <dt>专注时间</dt>
            <dd>{duration(totals.ms)}</dd>
          </div>
          <div>
            <dt>写下日记</dt>
            <dd>{totals.journals} 篇</dd>
          </div>
        </dl>
        <div className="year-grid">
          {year === start && (
            <p className="year-origin">
              <BookOpen aria-hidden />
              <span>
                <time dateTime={first}>{firstMonth} 月 {Number(first.slice(-2))} 日</time>
                翻开第一页
              </span>
            </p>
          )}
          {visibleMonths.map((m) => (
            <button
              key={m.month}
              disabled={pending}
              aria-pressed={month === m.month}
              aria-label={m.month + '月，记录' + m.days.size + '天'}
              onClick={() => setMonth(m.month)}
            >
              <span>{m.month} 月</span>
              {m.days.size > 0 && <small className="inked">{m.days.size} 天</small>}
            </button>
          ))}
        </div>
        <p className="month-info">
          {month} 月　完成 {selected.done} 件计划 · 专注 {duration(selected.ms)} · 日记 {selected.words} 字
        </p>
        <div className="record-links">
          {days.map((day) => (
            <Button key={day} variant="ghost" disabled={pending} onClick={() => visit(day)}>
              {month}/{day} <ArrowUpRight />
            </Button>
          ))}
          {!days.length && !pending && !status && <p>这个月还没有记录。</p>}
        </div>
      </section>
    </FolioDialog>
  )
}
