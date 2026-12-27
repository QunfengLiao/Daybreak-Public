import { Book, ChevronLeft, ChevronRight, Flag, Inbox, RotateCcw } from 'lucide-react'
import { Button, Segmented } from '../../../controls/src/components/ui/fields'
import { Month } from '../../components/Calendar'
import { adjacent, canFlip, inbox, scopeLabel, weekRange, yearOf, type Goal, type Period } from './model'
import { usePlanning } from './useSchedule'

const ranges = (Object.keys(scopeLabel) as Period[]).map(value => ({ value, label: scopeLabel[value] }))

export function PeriodBar({ period }: { period: Period }) {
  const book = usePlanning()
  const count = book.data?.entries.filter(e => e.at === inbox && !e.completed).length ?? 0
  return (
    <div className="period-bar" data-no-turn>
      <Segmented label="日程范围" value={period} options={ranges} onChange={p => book.go(p)}
        disabled={book.locked} className="periods" />
      {book.stale ? (
        <Button variant="ghost" className="pool-toggle" title={book.error} onClick={() => void book.reload()}>
          <RotateCcw />重试
        </Button>
      ) : (
        <Button variant="ghost" className="pool-toggle" aria-label="待安排" title="还没想好日期？先记在这里"
          disabled={book.locked || !book.ready} onClick={() => book.open({ kind: 'inbox' })}>
          <Inbox /><span>待安排</span>{count > 0 && <small>{count}</small>}
        </Button>
      )}
    </div>
  )
}

export function DailyDeadlines({ goals }: { goals: Goal[] }) {
  const book = usePlanning()
  return goals.map(g => (
    <button key={g.id} className="due-link" onClick={() => book.inspect(g)}>
      <Flag /><b>{g.title}</b><span>目标截止</span><ChevronRight />
    </button>
  ))
}

export function PeriodHeading({ title, script, art }: { title: string; script: string; art?: string }) {
  const { first, day, today, period, go, events, turn, locked } = usePlanning()
  const atFirst = !adjacent(day, first, period, -1)
  const date = period === 'week' ? <>
    <span className="full-week">{weekRange(day)}</span>
    <span className="compact-week">{weekRange(day, true)}</span>
  </> : period === 'month' ? yearOf(day) + ' 年' : '年度扉页'
  return (
    <header className="period-heading">
      <PeriodBar period={period} />
      <div className="range-paging">
        <button aria-label={atFirst ? '翻回封面' : period === 'month' ? '上个月' : '上一' + scopeLabel[period]} disabled={locked} onClick={() => turn(-1)}>
          {atFirst ? <Book /> : <ChevronLeft />}
        </button>
        <Month first={first} selected={day} today={today} events={events} label={date} select={target => go(period, target)} />
        <button aria-label={period === 'month' ? '下个月' : '下一' + scopeLabel[period]} onClick={() => turn(1)} disabled={locked || !canFlip(day, period)}>
          <ChevronRight />
        </button>
        {day !== today && <button className="to-present" onClick={() => go(period, today)} disabled={locked}>今天</button>}
      </div>
      <div className="period-title">
        <h1>{title}</h1><i aria-hidden>{script}</i>
      </div>
      {art && <div className="period-stamp" aria-hidden>
        <span><img draggable={false} alt="" src={art} /></span>
        <svg viewBox="0 0 120 60" fill="none" stroke="currentColor" strokeWidth="1.25">
          <circle cx="84" cy="30" r="26" /><circle cx="84" cy="30" r="22" />
          {[17, 22, 27, 32, 37].map(y => <path key={y} d={'M1 ' + y + 'c18 -10 24 9 43 1 7 -3 9 -5 18 -4'} />)}
          <path d="M65 24h38M65 36h38" />
          <text x="84" y="33" fontSize="8" stroke="none" textAnchor="middle" fill="currentColor">{day.slice(0, 7).replace('-', ' · ')}</text>
        </svg>
      </div>}
    </header>
  )
}
