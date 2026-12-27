import { useMemo, useState, type ReactNode } from 'react'
import { Book, Cake, ChevronDown, ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { Button } from '../../controls/src/components/ui/fields'
import { PaperPage, SelectField } from '../../controls/src/components/ui/layers'
import { localDate, shift, weekOf, pageNumber } from '../features/plans/calendar'
import { pad, reminders, type Occasion } from '../features/life/dates'
import { festival, lunarDate, lunarDay, lunarLabel, lunarMonths } from '../features/life/lunar'
import { daySchedule } from '../features/life/holidays'
import './calendar.css'

function DayMark({ schedule }: { schedule: ReturnType<typeof daySchedule> }) {
  return schedule ? (
    <i className="day-mark" data-work={schedule.mark === '班' || undefined} aria-hidden="true">
      {schedule.mark}
    </i>
  ) : null
}

type Props = {
  first: string
  selected: string
  today: string
  busy: boolean
  events: Occasion[]
  tools?: ReactNode
  deadlines?: ReactNode
  select: (day: string) => void
  cover: () => void
  life: (event: Occasion) => void
}
const last = '2100-12-31'
const weekdays = Array.from('一二三四五六日', (d) => '周' + d)
const month = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long' })

export function Month({ first, selected, today, events, select, label }: Pick<Props, 'first' | 'selected' | 'today' | 'events' | 'select'> & { label?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(selected)
  const year = Number(cursor.slice(0, 4))
  const m = Number(cursor.slice(5, 7))
  const start = cursor.slice(0, 7) + '-01'
  const minYear = Number(first.slice(0, 4))
  const minMonth = year === minYear ? Number(first.slice(5, 7)) : 1
  const cells = useMemo(() => {
    if (!open) return []
    const monday = weekOf(start)[0]
    return Array.from({ length: 42 }, (_, i) => {
      const key = shift(monday, i)
      const date = lunarDate(key)
      const holiday = festival(key)
      const names =
        key < first
          ? []
          : reminders(events, key)
              .filter((row) => !row.days)
              .map((row) => row.event.title)
      const lunar =
        date && (date.day === 1 ? (date.leap ? '闰' : '') + lunarMonths[date.month - 1] : lunarDay(date.day))
      return {
        key,
        holiday,
        names,
        schedule: daySchedule(key),
        label: [key, holiday, ...names].filter(Boolean).join(' '),
        sub: holiday || lunar,
      }
    })
  }, [start, open, first, events])
  function go(day: string) {
    setOpen(false)
    select(day)
  }
  return (
    <PaperPage
      title="月历"
      description="选择要翻到的日期"
      contentClassName="month-picker"
      trigger={
        <button type="button" className="month" aria-label="打开月历">
          <time dateTime={selected}>{label ?? month.format(localDate(selected))}</time>
          <ChevronDown />
        </button>
      }
      open={open}
      onOpenChange={(next) => {
        if (next) setCursor(selected)
        setOpen(next)
      }}
    >
      <div className="picker-bar">
        <Button
          variant="ghost"
          aria-label="上个月"
          disabled={year === minYear && m === minMonth}
          onClick={() => setCursor(shift(start, -1))}
        >
          <ChevronLeft />
        </Button>
        <SelectField
          label="切换年份"
          value={year + ' 年'}
          options={Array.from({ length: 2101 - minYear }, (_, i) => minYear + i + ' 年')}
          onChange={(s) => {
            const y = parseInt(s)
            setCursor(y + '-' + pad(y === minYear ? Math.max(m, Number(first.slice(5, 7))) : m) + '-01')
          }}
        />
        <SelectField
          label="切换月份"
          value={m + ' 月'}
          options={Array.from({ length: 13 - minMonth }, (_, i) => i + minMonth + ' 月')}
          onChange={(s) => setCursor(year + '-' + pad(parseInt(s)) + '-01')}
        />
        <Button
          variant="ghost"
          aria-label="下个月"
          disabled={year === 2100 && m === 12}
          onClick={() => setCursor(shift(start, 32))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="picker-grid">
        {weekdays.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {cells.map(({ key, holiday, names, label, sub, schedule }) => (
          <button
            key={key}
            aria-label={label}
            aria-description={schedule?.description}
            title={[label, schedule?.description].filter(Boolean).join(' · ')}
            aria-pressed={key === selected}
            aria-current={key === today ? 'date' : undefined}
            disabled={key < first || key > last}
            className={[
              key.slice(0, 7) !== start.slice(0, 7) && 'outside',
              holiday && 'holiday',
              names.length > 0 && 'marked',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => go(key)}
          >
            <b>{Number(key.slice(-2))}</b>
            <DayMark schedule={schedule} />
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <Button variant="ghost" onClick={() => go(today)}>
        回到今天
      </Button>
    </PaperPage>
  )
}

export default function Calendar(props: Props) {
  const { selected, today, first, events, busy, select, cover, life } = props
  const number = pageNumber(first, selected)
  const start = shift(selected, -((number - 1) % 7))
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const key = shift(start, i)
        return {
          key,
          weekday: (localDate(key).getDay() + 6) % 7,
          holiday: festival(key),
          schedule: daySchedule(key),
          marked: reminders(events, key).some((row) => row.days === 0),
        }
      }),
    [start, events],
  )
  const lunar = lunarDate(selected)
  const alerts = reminders(events, selected)
  return (
    <div className="dates">
      <div className="date-line" data-schedule={props.tools ? true : undefined}>
        <Month {...props} />
        <span>{lunar && '农历' + lunarLabel(lunar)}</span>
        {props.tools}
        {today !== selected ? (
          <Button variant="ghost" disabled={busy} onClick={() => select(today)}>
            今天
          </Button>
        ) : (
          <small>第 {number} 页</small>
        )}
      </div>
      <nav className="week" aria-label="选择日期">
        {selected === first ? (
          <button aria-label="翻回封面" disabled={busy} onClick={cover}>
            <Book />
          </button>
        ) : (
          <button
            aria-label="上周"
            disabled={busy}
            onClick={() => select(number <= 7 ? first : shift(selected, -7))}
          >
            <ChevronLeft />
          </button>
        )}
        {days.map(({ key, holiday, marked, weekday, schedule }) => (
          <button
            key={key}
            aria-label={key}
            aria-description={schedule?.description}
            title={schedule?.description || holiday || key}
            disabled={busy || key < first || key > last}
            aria-pressed={key === selected}
            aria-current={key === today ? 'date' : undefined}
            className={marked ? 'marked' : ''}
            onClick={() => select(key)}
          >
            <span className={holiday ? 'holiday' : ''}>
              {holiday || (key === today ? '今天' : weekdays[weekday])}
            </span>
            <strong>
              {Number(key.slice(-2))}
              {key === selected && (
                <svg className="date-circle" preserveAspectRatio="none" viewBox="0 0 52 37" aria-hidden="true">
                  <path
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    d="M36 4C20 0 3 10 3 21c0 20 46 15 46-4C49 6 35 2 20 6"
                  />
                </svg>
              )}
            </strong>
            <DayMark schedule={schedule} />
          </button>
        ))}
        <button
          aria-label="下周"
          disabled={busy || selected === last}
          onClick={() => select(shift(selected, 7) > last ? last : shift(selected, 7))}
        >
          <ChevronRight />
        </button>
      </nav>
      {(alerts.length > 0 || props.deadlines) && (
        <div className="day-alerts">
          {props.deadlines}
          {alerts.map(({ event, milestone, days }) => (
            <button key={event.id} onClick={() => life(event)}>
              {event.mode === 'birthday' ? <Cake /> : <Heart />}
              <b>{event.title}</b>
              {milestone}
              <span>{days ? '还有 ' + days + ' 天' : selected === today ? '就是今天' : '当天'}</span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
