import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Inbox, ListPlus, Repeat2, StickyNote, Trash2 } from 'lucide-react'
import { Button, Input, Segmented, Textarea } from '../../../controls/src/components/ui/fields'
import { SelectField } from '../../../controls/src/components/ui/layers'
import { Month } from '../../components/Calendar'
import { CategoryPicker } from '../focus/CategoryPicker'
import { useCategoryChange } from '../focus/useFocus'
import { duration } from '../focus/timer'
import { weekOf } from '../plans/calendar'
import { textProblem } from '../plans/model'
import { adjacent, atLabel, canFlip, clamp, dated, inbox, isWeek, lastDay, md, repeatDates, repeats, saveItem, validAt, weekday, weekKey, weekRange, type Entry, type Repeat, type Sheet } from './model'
import { changed, EditConflict } from './EditConflict'
import { usePlanning } from './useSchedule'

const slots = [
  { label: '具体日期', value: 'day' },
  { label: '某一周', value: 'week' },
  { label: '待安排', value: 'pool' },
] as const

function When({ at, change }: { at: string; change: (at: string) => void }) {
  const { first, day, today, events } = usePlanning()
  const where = at === inbox ? 'pool' : isWeek(at) ? 'week' : 'day'
  const [saved, setSaved] = useState(day)
  const date = at === inbox ? saved : isWeek(at) ? clamp(at.slice(5), first) : at
  return <div className="when-block">
    <Segmented label="安排到" options={slots} value={where} onChange={(next: typeof slots[number]['value']) => {
      if (dated(at)) setSaved(at)
      change(next === 'pool' ? inbox : next === 'week' ? weekKey(date)
        : weekKey(saved) === weekKey(date) ? saved : date)
    }} />
    {where === 'pool' ? <span className="quiet-row"><Inbox />还没有日期，之后再安排</span> :
      <div className="choose-when">
        <CalendarDays />
        <Month first={first} today={today} selected={date} events={events}
          label={where === 'week' ? weekRange(date) : atLabel(date, today)}
          select={d => { setSaved(d); change(where === 'week' ? weekKey(d) : d) }} />
        <Button variant="ghost" onClick={() => change(where === 'week' ? weekKey(today) : today)}>
          {where === 'week' ? '本周' : '今天'}
        </Button>
      </div>}
  </div>
}

export function ChooseGoal({ current, onChange, annual = false, year }: {
  current?: string | null; onChange: (id?: string) => void; annual?: boolean; year?: number
}) {
  const { data, day } = usePlanning()
  const options = (data?.goals ?? []).filter(goal => annual ? goal.period === String(year) : goal.period.length === 7)
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(b.period === day.slice(0, 7)) - Number(a.period === day.slice(0, 7))
      || b.period.localeCompare(a.period))
  if (current && !options.some(g => g.id === current)) return <p role="alert">
    关联目标已移除。<Button variant="ghost" onClick={() => onChange(undefined)}>解除关联</Button>
  </p>
  if (!options.length) return null
  const names = options.map(g => (annual ? '' : g.period.replace('-', ' · ') + '　') + g.title + (g.done ? '（已达成）' : ''))
  const used = new Set(['不关联'])
  const labels = names.map(name => {
    let label = name
    for (let i = 2; used.has(label); i++) label = name + ' · ' + i
    used.add(label)
    return label
  })
  const label = annual ? '年度心愿' : '月目标'
  return <div className="edit-line">
    <span>{label}</span>
    <SelectField label={'关联' + label} value={labels[options.findIndex(o => o.id === current)] || '不关联'}
      options={['不关联', ...labels]} onChange={v => onChange(options[labels.indexOf(v)]?.id)} />
  </div>
}

export function Arrange({ item }: { item: Entry }) {
  const book = usePlanning()
  const [week, setWeek] = useState(book.day)
  const [at, setAt] = useState(dated(item.at) ? item.at : book.day)
  const days = weekOf(week)
  const here = weekKey(week)
  const previous = adjacent(week, book.first, 'week', -1)
  async function place(target: string) {
    if (target !== item.at && await book.place(item, target)) book.dismiss()
  }
  return <div className="edit-stack">
    <h3 className="editing-name">{item.title}</h3>
    <div>
      <div className="arrange-nav">
        <Button variant="ghost" aria-label="上一周" disabled={!previous} onClick={() => setWeek(previous)}><ChevronLeft /></Button>
        <span aria-live="polite">{weekRange(week)}</span>
        <Button variant="ghost" aria-label="下一周" disabled={!canFlip(week, 'week')}
          onClick={() => setWeek(adjacent(week, book.first, 'week', 1))}><ChevronRight /></Button>
      </div>
      <div className="quick-days">
        {days.map(d => <button key={d} type="button" aria-label={'安排到' + md(d)}
          data-now={d === book.today} disabled={book.locked || d < book.first || d > lastDay || d === item.at}
          aria-current={d === item.at ? 'date' : undefined} onClick={() => void place(d)}>
          <span>{d === book.today ? '今天' : weekday(d)}</span>
          <b>{Number(d.slice(-2))}</b>
        </button>)}
      </div>
    </div>
    <div className="quick-moves">
      <Button variant="ghost" disabled={item.at === here} onClick={() => void place(here)}>
        <CalendarDays />{item.at === here ? '已在这一周' : '这一周，日期待定'}
      </Button>
      {item.at !== inbox && <Button variant="ghost" onClick={() => void place(inbox)}><Inbox />移回待安排</Button>}
    </div>
    <div className="planner-actions other-date">
      <div><small>其他日期</small>
        <Month first={book.first} today={book.today} selected={at} events={book.events} select={setAt}
          label={atLabel(at, book.today)} />
      </div>
      <Button variant="primary" disabled={at === item.at || book.locked} onClick={() => void place(at)}>确认安排<ArrowRight /></Button>
    </div>
  </div>
}

export function TaskEditor({ draft }: { draft: Extract<Sheet, { kind: 'task' }> }) {
  const book = usePlanning()
  const { clock, locked } = book
  const [copy, setCopy] = useState(false)
  const item = copy ? undefined : draft.item
  const current = item && book.data?.entries.find(t => t.id === item.id)
  const conflict = changed(item, current)
  const [title, setTitle] = useState(item?.title ?? '')
  const [note, setNote] = useState(item?.note ?? '')
  const [withNote, setWithNote] = useState(!!item?.note)
  const [category, setCategory] = useState(item?.category)
  const [goal, setGoal] = useState(draft.goal ?? item?.goal)
  const [at, setAt] = useState(draft.at)
  const [repeat, setRepeat] = useState<Repeat>('once')
  const [split, setSplit] = useState<string>()
  const [confirm, setConfirm] = useState(false)
  const [issue, setIssue] = useState('')
  const composing = useRef(false)
  useCategoryChange(clock.categoryEdit, edit => {
    if (edit.from === category) setCategory(edit.to)
  })
  const changing = !!item && item.at !== at
  const active = item && item.id === clock.active?.source?.id
  const dates = repeatDates(at, split !== undefined || item?.completed ? 'once' : repeat)
  const elapsed = item && book.sessions.reduce((s, r) => s + (r.planId === item.id ? r.elapsedMs : 0), 0)
  const datesValid = dates.every(d => validAt(d, book.first))
  const valid = datesValid && !conflict && (!goal || book.data?.goals.some(g => g.id === goal))
  const parts = split === undefined ? [title] : split.split(/\r?\n/).map(t => t.trim()).filter(Boolean)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (locked || composing.current || confirm || !valid) return
    if (split !== undefined && (parts.length < 2 || parts.length > 12)) {
      setIssue('请每行写一件事，写 2 至 12 件。')
      return
    }
    for (const t of parts) {
      const problem = textProblem({ title: t, note })
      if (problem) { setIssue(problem); return }
    }
    const values = split === undefined ? dates.map(date => ({ date, title })) : parts.map(title => ({ date: at, title }))
    const edits = values.map(({ date, title }, i) => {
      const first = i === 0 && item
      return saveItem(first ? first.id : crypto.randomUUID(), date,
        { title, note: i && split !== undefined ? '' : note, category }, goal, first ? first.at : undefined)
    })
    const message = split !== undefined ? '已拆成 ' + parts.length + ' 件事'
      : dates.length > 1 ? '已安排 ' + dates.length + ' 次'
      : item && !changing ? '计划已更新' : '已记入' + atLabel(at, book.today)
    if (await book.tasks(edits, message)) book.dismiss()
  }
  if (item && confirm && !conflict) return <div className="edit-stack">
    <h3 className="editing-name">删除「{item.title}」？</h3>
    <p>已记录的专注时长会保留。</p>
    <div className="planner-actions">
      <Button variant="ghost" autoFocus onClick={() => setConfirm(false)}>取消</Button>
      <Button className="danger" disabled={locked} onClick={async () => {
        if (await book.tasks([{ kind: 'remove', from: item.at, id: item.id }], '计划已删除')) book.dismiss()
      }}>确认删除</Button>
    </div>
  </div>
  return (
    <form className="edit-stack" onSubmit={submit} onCompositionStart={() => { composing.current = true }}
      onCompositionEnd={() => { composing.current = false }}
      onKeyDown={e => {
        if (e.key === 'Enter' && (e.nativeEvent.isComposing || composing.current || e.keyCode === 229 || e.repeat)) e.preventDefault()
      }}>
      {conflict && <EditConflict current={current} reload={() => {
        if (current) book.open({ kind: 'task', item: current, at: current.at }, true)
      }} label="另存为新计划" keep={() => { setConfirm(false); setCopy(true) }} />}
      {copy && <p>将保存为新计划，原记录保持不变。</p>}
      {split === undefined ? <Input className="ink-title" aria-label="计划名称" autoFocus autoComplete="off"
        placeholder="写下一件想做的事" value={title} onChange={e => { setTitle(e.target.value); setIssue('') }} /> :
        <label className="edit-field">每行一件事，第一件保留原便签与专注记录
          <Textarea autoFocus rows={4} aria-label="拆分内容" value={split} onChange={e => { setSplit(e.target.value); setIssue('') }} />
        </label>}
      <div className="sundries">
        <CategoryPicker label="计划分类" value={category} onChange={setCategory} clock={clock} disabled={locked} />
        {!withNote && <Button variant="ghost" onClick={() => setWithNote(true)}><StickyNote />加便签</Button>}
        {!!elapsed && <span>已专注 {duration(elapsed)}</span>}
      </div>
      {withNote && <Textarea aria-label="便签" rows={2} value={note} autoFocus={!item?.note}
        placeholder="下一步从哪里开始？" onChange={e => setNote(e.target.value)} />}
      <When at={at} change={setAt} />
      <ChooseGoal current={goal} onChange={setGoal} />
      {dated(at) && !item?.completed && !active && split === undefined && <div className="edit-line">
        <span><Repeat2 />重复</span>
        <SelectField label="重复安排" options={Object.values(repeats)} value={repeats[repeat]}
          onChange={v => setRepeat((Object.keys(repeats) as Repeat[]).find(k => repeats[k] === v) ?? 'once')} />
      </div>}
      {dates.length > 1 && <p className="repeat-preview">{dates.map(md).join('、')}。每次都能单独改期。</p>}
      {changing && item.priority && <p>移到其他日期后，将取消原来的重点。</p>}
      {active && <p>正在专注。结束计时后可以改期、拆分或删除。</p>}
      {!datesValid && <p role="alert">日期超出手帐范围，请重新选择。</p>}
      {issue && <p role="alert">{issue}</p>}
      <div className="planner-actions">
        {item && !active && !conflict && <>
          <Button variant="ghost" className="danger" aria-label="删除计划" disabled={locked} onClick={() => setConfirm(true)}><Trash2 /></Button>
          {!item.completed && <Button variant="ghost" onClick={() => {
            setIssue('')
            setSplit(split === undefined ? title + '\n' : undefined)
          }}><ListPlus />{split === undefined ? '拆分' : '不拆分'}</Button>}
        </>}
        <span />
        <Button variant="ghost" onClick={() => book.dismiss()}>取消</Button>
        <Button type="submit" variant="primary" disabled={locked || !valid || !(split ?? title).trim() || !!active && changing}>
          <Check />{split !== undefined ? '确认拆分' : item ? '保存修改' : '记下计划'}
        </Button>
      </div>
    </form>
  )
}
