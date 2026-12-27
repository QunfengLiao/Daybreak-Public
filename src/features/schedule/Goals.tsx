import { useMemo } from 'react'
import { ArrowUpRight, Check, ChevronRight, CornerDownRight, Flag, Heart, ImagePlus, Pencil, Plus } from 'lucide-react'
import { duration } from '../focus/timer'
import { daySchedule } from '../life/holidays'
import { reminders } from '../life/dates'
import { festival } from '../life/lunar'
import { PeriodHeading } from './PeriodBar'
import { AddPlan, PlanLine } from './PlanLine'
import { usePlanning } from './useSchedule'
import { dueOn, goalProgress, inMonth, lastDay, md, monthGrid, monthOf, weekday, yearOf, type Art, type Goal, type Schedule } from './model'

const monthNames = 'January February March April May June July August September October November December'.split(' ')

export function picture(art: Art | undefined, fallback = 0) {
  if (art?.picture) return art.picture
  const index = art?.art || fallback
  return index ? '/postcards/p' + String(index).padStart(2, '0') + '.webp' : ''
}

function GoalRow({ goal, data }: { goal: Goal; data: Schedule }) {
  const book = usePlanning()
  const annual = goal.period.length === 4
  const status = goalProgress(data, goal.id, book.sessions)
  const parent = data.goals.find(g => g.id === goal.parent)
  const next = status.children.find(g => !g.done)
  const hint = next ? Number(next.period.slice(-2)) + '月 · ' + next.title
    : status.children.length ? '关联月目标已全部完成' : parent?.title ||
      (goal.due ? md(goal.due) + '截止' : status.total ? '关联计划' : annual ? '关联月目标' : '关联计划')
  const label = annual ? '心愿' : '目标'
  const image = picture(goal)
  return <div className="goal-line" data-done={goal.done || undefined}>
    <button className="task-check" role="checkbox" aria-checked={goal.done}
      aria-label={label + ' · ' + goal.title} disabled={book.locked}
      onClick={() => {
        if (!goal.done && status.done < status.total) book.open({ kind: 'goal', id: goal.id, confirm: true })
        else void book.apply({ kind: 'goal', goal: { ...goal, done: !goal.done } }, goal.done ? '已重新打开' : '已达成' + label)
      }}><span>{goal.done && <Check />}</span></button>
    <button className="goal-open" aria-label={'查看' + label + ' · ' + goal.title} onClick={() => book.inspect(goal)}>
      {image && <img alt="" src={image} draggable={false} />}
      <span className="goal-summary">
        <b>{goal.title}</b>
        <small>{parent && <CornerDownRight />}{hint}</small>
      </span>
      <span className="goal-count">
        {status.total > 0 && <span>{status.done} / {status.total}</span>}
        {status.total > 0 && <i><i style={{ width: status.done / status.total * 100 + '%' }} /></i>}
        {!!status.elapsed && <small>{duration(status.elapsed)}</small>}
      </span>
      <ChevronRight />
    </button>
  </div>
}

function GoalList({ data, period }: { data: Schedule; period: string }) {
  const { today, open, locked } = usePlanning()
  const annual = period.length === 4
  const list = data.goals.filter(g => g.period === period)
  const label = annual ? '心愿' : '目标'
  const title = annual ? '年度心愿' : (period === today.slice(0, 7) ? '本月' : Number(period.slice(-2)) + '月') + '目标'
  const add = () => open({ kind: 'writeGoal', period })
  return <>
    <header className="range-right">
      <h2>{title}{!!list.length && <small>{list.filter(g => g.done).length} / {list.length}</small>}</h2>
      <button className="write-plan" disabled={locked} onClick={add}><Plus />添加{label}</button>
    </header>
    <div className="goal-list" key={period}>
      {!list.length && <button className="empty-writing" onClick={add} disabled={locked}>
        <Plus />{annual ? '写下一个心愿' : '写下一个月目标'}</button>}
      {list.map(goal => <GoalRow key={goal.id} data={data} goal={goal} />)}
    </div>
  </>
}

function MonthCalendar({ data }: { data: Schedule }) {
  const { day, today, first, go, events, locked, open } = usePlanning()
  function select(date: string) {
    go('month', date)
    // The adjacent page sits below the fold in the stacked layout.
    if (matchMedia('(max-width:820px)').matches) open({ kind: 'agenda', day: date })
  }
  const month = day.slice(0, 7)
  const cells = useMemo(() => {
    const groups = new Map<string, boolean>()
    for (const task of data.entries) groups.set(task.at, !!groups.get(task.at) || !task.completed)
    return monthGrid(month).map(key => {
      const available = key >= first && key <= lastDay
      const holiday = available && festival(key)
      const event = available && reminders(events, key).find(row => !row.days)?.event
      const due = dueOn(data.goals, key).length > 0
      const status = groups.has(key) ? (groups.get(key) ? '有计划' : '已完成') : ''
      const mark = daySchedule(key)
      const title = [key, event && event.title, holiday, mark?.description, due && '目标截止', status].filter(Boolean).join(' · ')
      return { key, available, holiday, event, due, status, mark, title }
    })
  }, [month, first, data, events])
  return <>
    <div className="planner-calendar" aria-label="月计划日历">
      {Array.from('一二三四五六日', n => <span key={n}>周{n}</span>)}
      {cells.map(({ key, available, holiday, event, due, status, mark, title }) => (
        <button key={key} data-date={key} data-other={!key.startsWith(month) || undefined}
          aria-label={title} title={title} disabled={!available || locked}
          aria-current={key === today ? 'date' : undefined} aria-pressed={day === key} onClick={() => select(key)}>
          <b>{Number(key.slice(-2))}</b>
          {mark && <i className="planner-rest" data-work={mark.mark === '班'}>{mark.mark}</i>}
          <span>
            {status && <i className="plan-dot" data-all={status === '已完成'} />}
            {event && <Heart />}{due && <Flag />}
            {!event && !due && holiday && <small>{holiday}</small>}
          </span>
        </button>
      ))}
    </div>
    <div className="month-legend">
      <span><i className="plan-dot" />有计划</span><span><i className="plan-dot" data-all="true" />已完成</span>
      <span><Heart />重要日子</span><span><Flag />截止日</span>
    </div>
  </>
}

export function MonthSpread({ data }: { data: Schedule }) {
  const { day, events, go, inspect, showEvent } = usePlanning()
  const month = day.slice(0, 7)
  const index = Number(month.slice(-2))
  const items = data.entries.filter(t => t.at === day)
  const notes = reminders(events, day).filter(e => !e.days)
  const due = dueOn(data.goals, day)
  return <>
    <div className="leaf range-leaf calendar-leaf">
      <PeriodHeading title={index + ' 月'} script={monthNames[index - 1]} />
      <MonthCalendar data={data} />
    </div>
    <div className="leaf range-leaf month-right">
      <GoalList data={data} period={month} />
      <div className="schedule-rule month-tasks">
        <button className="day-hop" onClick={() => go('day')}>{md(day)} {weekday(day)}<ArrowUpRight /></button>
        <i className="rule" /><AddPlan at={day} />
      </div>
      <div className="month-agenda" key={day}>
        {notes.map(({ event }) => <button className="month-event" key={event.id} onClick={() => showEvent(event)}>
          <Heart />{event.title}<ChevronRight /></button>)}
        {due.map(g => <button className="month-event" key={g.id} onClick={() => inspect(g)}>
          <Flag />{g.title} · 截止 <ChevronRight /></button>)}
        {items.map(item => <PlanLine item={item} key={item.id} assign />)}
        {!items.length && <AddPlan at={day} label="给这一天添一件事" />}
      </div>
    </div>
  </>
}

export function YearSpread({ data }: { data: Schedule }) {
  const { today, day, first, go, open } = usePlanning()
  const year = yearOf(day)
  const cover = data.opening ?? undefined
  const edit = () => open({ kind: 'opening' })
  return <>
    <div className="leaf range-leaf annual-leaf">
      <PeriodHeading title={String(year)} script="A year to remember" />
      <div className="year-polaroid">
        {data.pictures ? <>
          <button className="annual-picture" onClick={edit} aria-label="更换年度照片">
            <img alt="" src={picture(cover, 9)} draggable={false} /><span><ImagePlus />换照片</span>
          </button>
          <button className="year-motto" onClick={edit} aria-label="编辑年度寄语">
            <span>{cover?.motto || '写一句给今年自己的话'}</span><Pencil />
          </button>
        </> : <>
          <div className="annual-picture" aria-hidden />
          <div className="year-motto" role="status">正在翻阅…</div>
        </>}
      </div>
    </div>
    <div className="leaf range-leaf year-right" inert={!data.pictures}>
      <GoalList data={data} period={String(year)} />
      <div className="schedule-rule months-head"><h3>翻到某个月</h3><i className="rule" /></div>
      <div className="year-months">
        {Array.from({ length: 12 }, (_, i) => {
          const m = monthOf(day, i + 1)
          const count = data.goals.filter(g => g.period === m).length
          return <button key={m} className="month-link" disabled={m < first.slice(0, 7)}
            aria-label={year + '年' + (i + 1) + '月 · ' + count + ' 个目标'}
            aria-current={m === today.slice(0, 7) ? 'date' : undefined} onClick={() => go('month', inMonth(m, day, first))}>
            {i + 1} 月{!!count && <i className="plan-dot" />}
          </button>
        })}
      </div>
    </div>
  </>
}
