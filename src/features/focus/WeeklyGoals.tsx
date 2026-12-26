import { useState } from 'react'
import { Check, ChevronRight, Plus, Target } from 'lucide-react'
import { Button, Input } from '../../../controls/src/components/ui/fields'
import { PaperPage } from '../../../controls/src/components/ui/layers'
import { weekOf } from '../plans/calendar'
import { CategoryDot, CategoryPicker } from './CategoryPicker'
import { goalProgress, goalsFor, minute, summarize, totalGoal, type FocusDay, type Palette } from './statistics'
import { duration, type WeeklyGoal } from './timer'
import { useCategoryChange, type useFocus } from './useFocus'

type Clock = ReturnType<typeof useFocus>
type ProgressProps = {
  goals: WeeklyGoal[]
  summary: ReturnType<typeof summarize>
  inks?: Palette
  edit?: (goal: WeeklyGoal) => void
}

export function GoalRows({ goals, summary, inks, edit }: ProgressProps) {
  return (
    <div className="weekly-progress">
      {goals.map(goal => {
        const name = goal.category ?? totalGoal
        const ms = goal.category ? summary.totals.get(name) ?? 0 : summary.ms
        const { reached, left, percent } = goalProgress(ms, goal.minutes)
        const contents = (
          <>
            <span className="target-title">
              {goal.category ? <CategoryDot name={goal.category} inks={inks} /> : <Target />}
              <b title={name}>{name}</b>
              <span>{duration(ms).trim()} / {duration(goal.minutes * minute).trim()}</span>
              {edit && <ChevronRight />}
            </span>
            <span className="target-line">
              <span className="target-track" aria-hidden>
                <i style={{ width: percent + '%' }} />
              </span>
              {reached ? <span className="target-met"><Check />已达成</span>
                : <span>{percent}% · 还差 {duration(Math.ceil(left / 1000) * 1000).trim()}</span>}
            </span>
          </>
        )
        return edit ? <button type="button" key={name} onClick={() => edit(goal)} aria-label={'编辑目标 · ' + name}>{contents}</button>
          : <div key={name}>{contents}</div>
      })}
    </div>
  )
}

function GoalSettings({ clock, today, index }: { clock: Clock; today: string; index: Map<string, FocusDay> }) {
  const week = weekOf(today)
  const goals = goalsFor(clock.data.goals, today)
  const [editing, setEditing] = useState(!goals.length)
  const [category, setCategory] = useState<string | null>()
  useCategoryChange(clock.categoryEdit, ({ from, to }) => {
    // Null requires a fresh choice. Undefined would silently edit the total goal.
    if (category === from) setCategory(to ?? null)
  })
  const [hours, setHours] = useState('')
  const [mins, setMins] = useState('')
  const [remove, setRemove] = useState(false)
  const [failed, setFailed] = useState(false)
  const target = goals.find(g => g.category === category)
  const value = Number(hours) * 60 + Number(mins)
  const valid = /^\d{0,3}$/.test(hours) && /^\d{0,2}$/.test(mins) && Number(mins) < 60
    && value >= 1 && value <= 7 * 24 * 60
  const invalid = !!(hours || mins) && !valid
  function prepare(name?: string | null) {
    const goal = goals.find(g => g.category === name)
    setCategory(name)
    setHours(goal ? String(Math.floor(goal.minutes / 60)) : '')
    setMins(goal ? String(goal.minutes % 60) : '')
    setFailed(false)
    setRemove(false)
    setEditing(true)
  }
  async function commit(minutes: number) {
    if (category === null) return
    const saved = await clock.setGoal({ week: week[0], category, minutes })
    if (!saved) return setFailed(true)
    setRemove(false)
    setEditing(false)
    setFailed(false)
  }
  if (!editing) return (
    <>
      <GoalRows goals={goals} summary={summarize(index, week)} inks={clock.data} edit={g => prepare(g.category)} />
      {!goals.length && <p>本周还没有目标。</p>}
      <Button variant="ghost" className="goal-add" onClick={() => prepare(goals.some(g => !g.category) ? null : undefined)}>
        <Plus />添加目标
      </Button>
    </>
  )
  return (
    <form className="goal-editor" onSubmit={e => {
      e.preventDefault()
      if (!remove && valid && !clock.busy && value !== target?.minutes) void commit(value)
    }}>
      <div className="goal-category">
        <span>目标分类</span>
        <CategoryPicker goal clock={clock} value={category} placeholder={category === null ? '选择分类' : totalGoal}
          label="目标分类" disabled={remove} onChange={name => {
            if (target || goals.some(g => g.category === name)) prepare(name)
            else setCategory(name)
          }} />
      </div>
      <div className="goal-duration">
        <span>每周专注</span>
        <label><Input inputMode="numeric" aria-label="目标小时" maxLength={3} value={hours} placeholder="0"
          onFocus={e => e.target.select()} disabled={remove} onChange={e => setHours(e.target.value)} />小时</label>
        <label><Input inputMode="numeric" aria-label="目标分钟" maxLength={2} value={mins} placeholder="0"
          onFocus={e => e.target.select()} disabled={remove} onChange={e => setMins(e.target.value)} />分钟</label>
      </div>
      {invalid && <small role="alert">总时长需在 1 分钟到 168 小时之间，分钟栏填 0–59。</small>}
      {failed && <small role="alert">{clock.error || '这次没有保存，请重试。'}</small>}
      {remove ? (
        <>
          <p>从本周起移除「{category ?? totalGoal}」目标？过去各周的进度会保留。</p>
          <div className="goal-actions">
            <Button variant="ghost" disabled={clock.busy} onClick={() => setRemove(false)}>取消</Button>
            <Button className="danger" disabled={clock.busy} onClick={() => void commit(0)}>确认移除</Button>
          </div>
        </>
      ) : (
        <div className="goal-actions">
          {target && <Button variant="ghost" className="danger" onClick={() => setRemove(true)}>移除目标</Button>}
          {goals.length > 0 && <Button variant="ghost" onClick={() => setEditing(false)}>取消</Button>}
          <Button variant="primary" type="submit" disabled={clock.busy || category === null || !valid || value === target?.minutes}>
            {target ? '保存修改' : '设定目标'}
          </Button>
        </div>
      )}
    </form>
  )
}

export function WeeklyGoals({ clock, index, today, open, onOpenChange }: {
  clock: Clock
  index: Map<string, FocusDay>
  today: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <PaperPage title="每周目标" description="每周一重新累计。修改从本周生效，以后每周沿用。"
      contentClassName="weekly-goals" closeLabel="关闭每周目标" open={open} onOpenChange={onOpenChange}
      trigger={<Button variant="ghost" className="show-goals" aria-label="每周目标"><Target />每周目标</Button>}>
      <GoalSettings key={weekOf(today)[0]} clock={clock} index={index} today={today} />
    </PaperPage>
  )
}
