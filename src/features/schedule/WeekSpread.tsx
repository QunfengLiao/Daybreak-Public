import { ArrowUpRight, ArrowRightFromLine, CheckCircle2, Clock3, Heart, MoveRight, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { SelectField } from '../../../controls/src/components/ui/layers'
import { duration } from '../focus/timer'
import { reminders } from '../life/dates'
import { festival } from '../life/lunar'
import { shift, weekOf } from '../plans/calendar'
import { art } from '../postcards/gallery'
import { dueOn, focusIn, isoWeek, lastDay, layouts, md, weekday, weekEntries, weekKey, weekTitle, type Entry, type Layout, type Schedule } from './model'
import { AddPlan, PlanLine } from './PlanLine'
import { PeriodHeading } from './PeriodBar'
import { usePlanning } from './useSchedule'

function LayoutChoice() {
  const book = usePlanning()
  return <SelectField className="week-choice" label="周版式" value={layouts[book.layout]}
    options={Object.values(layouts)} onChange={v => {
      const choice = (Object.keys(layouts) as Layout[]).find(key => layouts[key] === v)
      if (choice) book.setLayout(choice)
    }} />
}

function Pool({ items, at, compact = false }: { items: Entry[]; at: string; compact?: boolean }) {
  const book = usePlanning()
  return (
    <section className={'week-pool' + (compact ? ' pool-tile' : '')} data-receive={at} aria-label="本周未定日期">
      <div className="schedule-rule">
        <h3>未定日期 <small>{items.length}</small></h3>
        <i className="rule" />
        <AddPlan at={at} compact={compact} label={compact ? '添加本周计划' : '添加计划'} />
      </div>
      <div className="pool-rows">
        {items.map(item => <PlanLine key={item.id} item={item} drag mini={compact} hint={!compact} assign />)}
        {!items.length && <button type="button" className="empty-writing" onClick={() => book.open({ kind: 'task', at })}>
          <Plus />{compact ? '写下计划' : '这周想做什么？'}
        </button>}
      </div>
    </section>
  )
}

function Slot({ day, items, tile = false }: { day: string; items: Entry[]; tile?: boolean }) {
  const { today, first, placed, events, data, go, open } = usePlanning()
  const valid = day >= first && day <= lastDay
  const active = today === day
  const event = useMemo(() => valid && reminders(events, day).find(e => !e.days)?.event, [day, valid, events])
  const due = dueOn(data?.goals ?? [], day)[0]
  const tag = valid && ((event && event.title) || (due && due.title + '截止') || festival(day))
  const recent = items.find(t => t.id === placed && !t.completed)
  const visible = (recent ? [recent, ...items.filter(t => t.id !== placed)] : items).slice(0, tile ? 2 : 1)
  const more = items.length - visible.length
  const label = md(day) + ' ' + weekday(day)
  return (
    <div className={'week-slot' + (tile ? ' tile' : '')} data-receive={valid ? day : undefined}
      data-date={day} data-today={active || undefined} aria-disabled={!valid}>
      <button className="slot-date" type="button" disabled={!valid} aria-label={valid ? '打开' + label + '的日计划' : label + ' · 不可选'}
        onClick={() => go('day', day)}>
        <strong>{Number(day.slice(-2))}</strong><span>{active ? '今天' : weekday(day)}</span>
      </button>
      {valid ? <>
        <div className="slot-content">
          {visible.map(t => <PlanLine item={t} key={t.id} mini drag />)}
          {!items.length && !tag && <button type="button" className="free-slot"
            onClick={() => open({ kind: 'task', at: day })}>{day < today ? '补一件事' : '还没安排'}</button>}
          {!!tag && <button className="slot-event" title={tag} type="button" onClick={() => go('day', day)}>
            {event && <Heart />}<span>{tag}</span>
          </button>}
          {more > 0 && <button className="remaining" onClick={() => open({ kind: 'agenda', day })}
            aria-label={'查看' + label + '全部 ' + items.length + ' 件事'}>+{more}</button>}
        </div>
        <AddPlan compact at={day} label={label + '添加计划'} />
      </> : shift(day, 1) === first ? <span className="prelude">手帐从 {md(first)} 开始</span> : null}
    </div>
  )
}

function DaySelector({ days, items }: { days: string[]; items: Entry[] }) {
  const { day, today, first, go } = usePlanning()
  return <div className="week-selector">
    {days.map(d => <button key={d} type="button" aria-pressed={d === day}
      disabled={d < first || d > lastDay} onClick={() => go('week', d)}
      data-receive={d >= first && d <= lastDay ? d : undefined}>
      <span>{d === today ? '今天' : weekday(d)}</span>
      <strong>{Number(d.slice(-2))}</strong>
      <i data-filled={items.some(t => t.at === d) || undefined} />
    </button>)}
  </div>
}

export function WeekSpread({ data }: { data: Schedule }) {
  const { day, today, go, open, sessions, layout, locked, placed } = usePlanning()
  const days = weekOf(day)
  const pool = weekKey(day)
  const items = weekEntries(data.entries, day)
  const pending = items.filter(item => item.at === pool)
  const dated = items.filter(item => item.at === day)
  const elapsed = useMemo(() => focusIn(sessions, days[0], days[6]), [sessions, days[0]])
  const number = isoWeek(day)
  // Thursday identifies the same month for every day of a crossing week.
  const stamp = art([42, 4, 36, 37, 15, 38, 39, 10, 46, 40, 41, 20][Number(days[3].slice(5, 7)) - 1]).src
  const detail = layout === 'detail'
  const grid = layout === 'grid'
  const title = weekTitle(day, today)
  const stats = (
    <div className="week-tallies">
      <span><CheckCircle2 />{items.length ? '完成 ' + items.filter(item => item.completed).length + ' / ' + items.length + ' 件' : '本周还没有计划'}</span>
      <span><Clock3 />专注 {duration(elapsed)}</span>
    </div>
  )
  const slots = days.map(d => <Slot key={d} day={d} items={items.filter(item => item.at === d)} tile={grid} />)
  return <>
    <div className="leaf range-leaf week-left">
      <PeriodHeading title={title} script={'Week ' + String(number).padStart(2, '0')} art={stamp} />
      {detail && <DaySelector days={days} items={items} />}
      {grid ? <div className="week-tiles">
        <Pool items={pending} at={pool} compact />
        {slots.slice(0, 3)}
      </div> : <Pool items={pending} at={pool} />}
      {!grid && <div className="week-foot">
        {!!pending.length && !detail && <p><MoveRight /><span>拖到右页，或点「安排」选一天</span><span>点「安排」选一天</span></p>}
        {stats}
      </div>}
    </div>
    <div className="leaf range-leaf week-right">
      <header className="range-right">
        {grid ? stats : detail ? <button className="day-hop" onClick={() => go('day')}>
          {md(day)} {weekday(day)}<ArrowUpRight />
        </button> : <h2>七日安排</h2>}
        <LayoutChoice />
        <button className="review-week" aria-label="移到下周" title="回顾本周，选择未完成的计划移到下周" onClick={() => open({ kind: 'review' })} disabled={locked}>
          <ArrowRightFromLine /><span>移到下周</span>
        </button>
      </header>
      {detail ? <div className="week-detail" data-receive={day}>
        <div className="schedule-rule"><h3>当日计划 <small>{dated.length}</small></h3><i className="rule" />
          <AddPlan at={day} /></div>
        <div className="detail-entries">
          {dated.map(t => <PlanLine key={t.id} item={t} hint drag assign />)}
          {!dated.length && <button type="button" className="empty-writing" onClick={() => open({ kind: 'task', at: day })}>
            <Plus />给这一天添一件事
          </button>}
        </div>
      </div> : <div className={grid ? 'week-tiles' : 'seven-days'} data-placed={placed}>
        {grid ? slots.slice(3) : slots}
      </div>}
    </div>
  </>
}
