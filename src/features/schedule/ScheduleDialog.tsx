import { useLayoutEffect, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { ArrowRight, Check, ChevronLeft, Clock3, Flag, Heart, X } from 'lucide-react'
import { Button } from '../../../controls/src/components/ui/fields'
import { duration } from '../focus/timer'
import { reminders } from '../life/dates'
import { shift, weekOf } from '../plans/calendar'
import { GoalDetail, GoalEditor, LinkExisting } from './GoalEditor'
import { AddPlan, PlanLine } from './PlanLine'
import { Arrange, TaskEditor } from './TaskEditor'
import { dueOn, focusIn, inbox, isWeek, lastDay, md, move, validAt, weekEntries, weekKey, weekRange, weekday, type Sheet } from './model'
import { usePlanning } from './useSchedule'
import './edit.css'

function PoolInbox() {
  const book = usePlanning()
  const rows = book.data!.entries.filter(t => t.at === inbox)
  return <div className="edit-stack">
    <div className="schedule-rule">
      <h3>还没定时间 <small>{rows.filter(t => !t.completed).length}</small></h3><i className="rule" />
      <AddPlan at={inbox} />
    </div>
    {rows.length ? <div>{rows.map(t => <PlanLine key={t.id} item={t} hint assign />)}</div>
      : <button className="empty-writing" onClick={() => book.open({ kind: 'task', at: inbox })}>
        想到什么先记下，日期以后再定。
      </button>}
  </div>
}

function DayAgenda({ day }: { day: string }) {
  const book = usePlanning()
  const items = book.data!.entries.filter(t => t.at === day)
  const events = reminders(book.events, day).filter(e => !e.days)
  return <div className="edit-stack">
    {events.map(({ event }) => <button key={event.id} className="month-event" onClick={() => {
      book.dismiss(true)
      book.showEvent(event)
    }}><Heart />{event.title}</button>)}
    {dueOn(book.data!.goals, day).map(goal => <button key={goal.id} className="month-event"
      onClick={() => book.inspect(goal)}><Flag />{goal.title} · 截止</button>)}
    <div className="schedule-rule">
      <h3>当日计划 <small>{items.length}</small></h3><i className="rule" />
      <AddPlan at={day} />
    </div>
    <div>{items.map(t => <PlanLine key={t.id} item={t} hint assign />)}</div>
    <div className="planner-actions">
      <Button variant="secondary" onClick={() => book.go('day', day)}>打开日计划<ArrowRight /></Button>
    </div>
  </div>
}

function Review() {
  const book = usePlanning()
  const { day, first, data, sessions } = book
  const days = weekOf(day)
  const all = weekEntries(data!.entries, day)
  const pending = all.filter(t => !t.completed)
  const target = weekKey(shift(day, 7))
  const [picked, setPicked] = useState<string[]>([])
  const movable = pending.filter(item => picked.includes(item.id) && book.clock.active?.source?.id !== item.id)
  async function transfer() {
    if (!movable.length) return
    const ok = await book.tasks(movable.map(t => move(t, target)), '已把 ' + movable.length + ' 件事移到下周')
    if (ok) book.go('week', shift(day, 7))
  }
  return <div className="edit-stack">
    <h3 className="editing-name">{weekRange(day)}</h3>
    <div className="goal-summary-line">
      <span>完成 {all.length - pending.length} / {all.length} 件</span>
      <span><Clock3 />专注 {duration(focusIn(sessions, days[0], days[6]))}</span>
    </div>
    <div className="quick-days">
      {days.map(d => {
        const items = all.filter(t => t.at === d)
        return <button key={d} type="button" onClick={() => book.go('day', d)} disabled={d < first || d > lastDay}
          data-now={d === book.today} aria-label={md(d) + '日计划'}>
          <span>{weekday(d)}</span>
          <b>{items.filter(t => t.completed).length}/{items.length}</b>
        </button>
      })}
    </div>
    {pending.length && validAt(target, first) ? <>
      <div className="schedule-rule"><h3>带到下周</h3><i className="rule" /></div>
      <p>只移动选中的事项，具体日期下周再定。已经投入的时间保留在原来的日期。</p>
      <div className="transfer-list">
        {pending.map(item => {
          const selected = picked.includes(item.id)
          const active = book.clock.active?.source?.id === item.id
          return <button key={item.id} type="button" role="checkbox" aria-checked={selected} disabled={active || book.locked}
            onClick={() => setPicked(ids => selected ? ids.filter(id => id !== item.id) : [...ids, item.id])}>
            <i>{selected && <Check />}</i><span>{item.title}</span>
            <small>{active ? '专注中' : isWeek(item.at) ? '未定日期' : weekday(item.at)}</small>
          </button>
        })}
      </div>
      <div className="planner-actions">
        <Button variant="ghost" onClick={() => book.dismiss()}>取消</Button>
        <Button variant="primary" disabled={book.locked || !movable.length} onClick={() => void transfer()}>
          移到下周{movable.length > 0 && ' · ' + movable.length}<ArrowRight />
        </Button>
      </div>
    </> : <p>{all.length ? '没有需要转到下周的计划。' : '这周还没有记录。'}</p>}
  </div>
}

function title(sheet: Sheet) {
  switch (sheet.kind) {
    case 'inbox': return '待安排'
    case 'review': return '移到下周'
    case 'agenda': return md(sheet.day) + ' ' + weekday(sheet.day)
    case 'task': return sheet.item ? '编辑计划' : '添加计划'
    case 'arrange': return '安排到哪一天？'
    case 'opening': return '编辑年度扉页'
    case 'goal': return '目标详情'
    case 'writeGoal': return (sheet.id ? '编辑' : '添加') + (sheet.period.length === 4 ? '年度心愿' : '月目标')
    case 'link': return '关联已有记录'
  }
}
function SheetContent({ sheet }: { sheet: Sheet }) {
  const book = usePlanning()
  if (!book.data) return book.error ? null : <p role="status">正在翻阅…</p>
  switch (sheet.kind) {
    case 'inbox': return <PoolInbox />
    case 'review': return <Review />
    case 'agenda': return <DayAgenda day={sheet.day} />
    case 'task': return <TaskEditor draft={sheet} />
    case 'arrange': {
      const current = book.data.entries.find(t => t.id === sheet.item.id)
      return current ? <Arrange item={current} key={current.at} /> : <p role="alert">计划已移走或删除，请返回查看。</p>
    }
    case 'writeGoal':
    case 'opening': return <GoalEditor draft={sheet} />
    case 'goal':
    case 'link': {
      const goal = book.data.goals.find(g => g.id === sheet.id)
      if (!goal) return <p role="alert">目标已移除，请返回查看。</p>
      return sheet.kind === 'link' ? <LinkExisting goal={goal} /> : <GoalDetail goal={goal} confirm={sheet.confirm} />
    }
  }
}

export function ScheduleDialog() {
  const book = usePlanning()
  const { sheet, depth, locked, error, stale, trigger } = book
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!sheet || !panel.current) return
    panel.current.scrollTop = 0
    if (!panel.current.contains(document.activeElement)) panel.current.focus({ preventScroll: true })
  }, [sheet])
  useLayoutEffect(() => {
    if (error && sheet && panel.current) panel.current.scrollTop = 0
  }, [error, sheet])
  return <Dialog.Root open={!!sheet} onOpenChange={open => { if (!open && !locked) book.dismiss() }}>
    {sheet && <Dialog.Portal>
      <Dialog.Overlay className="scrim" />
      <Dialog.Content ref={panel} aria-describedby={undefined} className="panel insert slip schedule-dialog"
        onOpenAutoFocus={e => {
          e.preventDefault()
          const field = panel.current?.querySelector<HTMLInputElement>('.ink-title, input[type=search]')
          ;(field ?? panel.current)?.focus({ preventScroll: true })
        }}
        onCloseAutoFocus={e => {
          e.preventDefault()
          const target = trigger.current
          const fallback = document.querySelector<HTMLElement>('.page-contents .periods button[data-state=on]')
          requestAnimationFrame(() => (target?.isConnected ? target : fallback)?.focus({ preventScroll: true }))
        }}
        onPointerDownOutside={e => {
          if (locked || ['task', 'writeGoal', 'opening'].includes(sheet.kind)) e.preventDefault()
          else book.dismiss(true)
        }}>
        <div className="insert-heading">
          {depth > 1 && <Button variant="ghost" className="close" aria-label="返回上一级" disabled={locked}
            onClick={() => book.dismiss()}><ChevronLeft /></Button>}
          <Dialog.Title>{title(sheet)}</Dialog.Title>
          <Button variant="ghost" className="close" disabled={locked} aria-label="关闭日程面板"
            onClick={() => book.dismiss(true)}><X /></Button>
        </div>
        {error && <div role="alert">{error}
          {stale && <Button variant="ghost" onClick={() => void book.reload()}>重新读取</Button>}
        </div>}
        <fieldset disabled={locked || stale}>
          <SheetContent key={book.sheetKey} sheet={sheet} />
        </fieldset>
        {book.undo && ['inbox', 'agenda', 'goal'].includes(sheet.kind) && <div role="status" className="planner-undo">
          <span>{book.undo.message}</span>
          <Button variant="ghost" disabled={locked} onClick={book.restore}>撤销</Button>
        </div>}
      </Dialog.Content>
    </Dialog.Portal>}
  </Dialog.Root>
}
