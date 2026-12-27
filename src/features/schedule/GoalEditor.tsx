import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Check, ChevronRight, Clock3, CornerDownRight, Flag, ImagePlus, Link2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button, Input, Textarea } from '../../../controls/src/components/ui/fields'
import { SelectField } from '../../../controls/src/components/ui/layers'
import { readPhoto } from '../skins/appearance'
import { duration } from '../focus/timer'
import { pad } from '../life/dates'
import { changed, EditConflict } from './EditConflict'
import { picture } from './Goals'
import { ChooseGoal } from './TaskEditor'
import { PlanLine } from './PlanLine'
import { atLabel, clamp, goalProgress, inMonth, md, monthEnd, saveItem, weekKey, yearOf, type Art, type Goal, type Sheet } from './model'
import { usePlanning } from './useSchedule'
import editions from '../postcards/editions.json'

function ArtPicker({ value, onChange, setBusy, cover }: {
  value: Art; onChange: (v: Art) => void; setBusy: (busy: boolean) => void; cover: boolean
}) {
  const [error, setError] = useState('')
  const current = picture(value, cover ? 9 : undefined)
  async function load(file: File) {
    setBusy(true)
    setError('')
    try {
      const { src } = await readPhoto(file, true)
      onChange({ art: 0, picture: src })
    } catch (e) {
      setError(e instanceof Error ? e.message : '无法打开这张照片')
    } finally { setBusy(false) }
  }
  return <div className="art-picker">
    <div className="edit-line">
      <span>{cover ? '扉页照片' : '心愿配图'}</span>
      {(value.art !== 0 || value.picture) && <Button variant="ghost" onClick={() => onChange({ art: 0 })}>
        {cover ? '恢复默认' : '移除配图'}
      </Button>}
      <label className="key key-ghost upload-art"><ImagePlus />本机照片
        <input type="file" aria-label="选择本机照片" accept="image/jpeg,image/png,image/webp" onChange={e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void load(file)
        }} />
      </label>
    </div>
    {current && <img className="art-proof" src={current} draggable={false} alt={cover ? '年度扉页预览' : '心愿配图预览'} />}
    <div className="art-strip">
      {[1, 9, 15, 24, 29, 36, 42, 46].map(art => (
        <button key={art} type="button" title={editions[art - 1].title} aria-pressed={current === picture({ art })}
          onClick={() => { setError(''); onChange({ art }) }}>
          <img src={picture({ art })} alt={editions[art - 1].title} draggable={false} />
        </button>
      ))}
    </div>
    {error && <p role="alert">{error}</p>}
  </div>
}

export function GoalEditor({ draft }: { draft: Extract<Sheet, { kind: 'writeGoal' }> | { kind: 'opening' } }) {
  const book = usePlanning()
  const opening = draft.kind === 'opening'
  const live = opening ? book.data?.opening : book.data?.goals.find(g => g.id === draft.id)
  const [original, setOriginal] = useState(live)
  const [copy, setCopy] = useState(false)
  const conflict = !copy && changed(original, live)
  const existing = !copy && original && 'title' in original ? original : null
  const [period, setPeriod] = useState(opening ? String(yearOf(book.day)) : draft.period)
  const [parent, setParent] = useState<string | null | undefined>(existing?.parent ?? (opening ? undefined : draft.parent))
  const [title, setTitle] = useState(existing?.title ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [due, setDue] = useState(existing?.due ?? '')
  const [motto, setMotto] = useState(book.data?.opening?.motto ?? '')
  const [art, setArt] = useState<Art>({ art: original?.art ?? 0, picture: original?.picture })
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const annual = period.length === 4
  const lower = clamp(period + (annual ? '-01-01' : '-01'), book.first)
  const upper = annual ? period + '-12-31' : monthEnd(period)
  const firstMonth = yearOf(period) === yearOf(book.first) ? Number(book.first.slice(5, 7)) : 1
  const name = annual ? '心愿' : '目标'
  const valid = !conflict && (!parent || book.data?.goals.some(g => g.id === parent)) && (opening ? [...motto].length <= 52 : !!title.trim() && [...title.trim()].length <= 120 &&
    [...note].length <= 320 && (!due || (due >= lower && due <= upper)))
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || !valid || book.locked) return
    if (opening) {
      if (await book.apply({ kind: 'opening', opening: { year: yearOf(period), motto, ...art } }, '年度扉页已保存')) book.dismiss()
    } else {
      const goal = {
        id: existing?.id ?? crypto.randomUUID(), title: title.trim(), period,
        parent, due: due || null, done: !!existing?.done, note: note.trim(), ...art,
      }
      if (await book.apply({ kind: 'goal', goal }, name + '已保存')) book.dismiss()
    }
  }
  if (confirm && !conflict && existing) return <div className="edit-stack">
    <h3 className="editing-name">删除「{existing.title}」？</h3>
    <p>只解除关联，已有{annual ? '月目标、' : ''}计划和专注记录都会保留。</p>
    <div className="planner-actions">
      <Button variant="ghost" autoFocus onClick={() => setConfirm(false)}>取消</Button>
      <Button className="danger" disabled={book.locked} onClick={async () => {
        if (await book.apply({ kind: 'removeGoal', id: existing.id }, name + '已删除')) book.dismiss(true)
      }}>确认删除</Button>
    </div>
  </div>
  return <form className="edit-stack" onSubmit={submit} onKeyDown={e => {
    if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229 || e.repeat)) e.preventDefault()
  }}>
    {conflict && <EditConflict current={live} reload={() => book.open(draft, true)}
      label={opening ? '保留我的扉页草稿' : '另存为新' + name}
      keep={() => {
        setConfirm(false)
        if (opening) setOriginal(live)
        else setCopy(true)
      }} />}
    {copy && <p>将保存为新{name}，原记录保持不变。</p>}
    {opening ? <label className="edit-field">年度寄语
      <Textarea aria-label="年度寄语" value={motto} rows={2} placeholder="给今年的自己写一句话" maxLength={52}
        onChange={e => setMotto(e.target.value)} />
    </label> : <>
      <Input aria-label={name + '名称'} autoComplete="off" className="ink-title" autoFocus value={title}
        onChange={e => setTitle(e.target.value)} placeholder={annual ? '这一年，想实现什么心愿？' : '这个月，想完成什么？'} />
      {title.trim().length > 120 && <p role="alert">名称最多 120 个字。</p>}
      {!annual && !existing && <div className="edit-line">
        <span>目标月份</span>
        <SelectField label="目标月份" value={Number(period.slice(5)) + ' 月'}
          options={Array.from({ length: 13 - firstMonth }, (_, i) => firstMonth + i + ' 月')}
          onChange={v => { setPeriod(period.slice(0, 5) + pad(parseInt(v))); setDue('') }} />
      </div>}
      <div className="edit-line date-edit">
        <label htmlFor="goal-date">截止日期 <small>可选</small></label>
        <Input type="date" id="goal-date" min={lower} max={upper} value={due} onChange={e => setDue(e.target.value)} />
        {due && <Button variant="ghost" onClick={() => setDue('')}>清除</Button>}
      </div>
      {!annual && <ChooseGoal annual year={yearOf(period)} current={parent} onChange={setParent} />}
      <label className="edit-field">怎样算完成？ <small>可选</small>
        <Textarea aria-label="完成标准" rows={2} maxLength={320} value={note} placeholder="写下自己认可的完成标准"
          onChange={e => setNote(e.target.value)} />
      </label>
    </>}
    {annual && <ArtPicker cover={opening} value={art} onChange={setArt} setBusy={setBusy} />}
    <div className="planner-actions">
      {existing && !conflict && <Button variant="ghost" className="danger" disabled={busy} onClick={() => setConfirm(true)}><Trash2 />删除</Button>}
      <span />
      <Button variant="ghost" onClick={() => book.dismiss()}>取消</Button>
      <Button type="submit" variant="primary" disabled={!valid || book.locked || busy}>
        <Check />{busy ? '处理照片中' : opening ? '写在扉页' : existing ? '保存修改' : '记下' + name}
      </Button>
    </div>
  </form>
}

export function GoalDetail({ goal, confirm }: { goal: Goal; confirm?: boolean }) {
  const book = usePlanning()
  const data = book.data!
  const annual = goal.period.length === 4
  const { done, total, elapsed, children, items } = goalProgress(data, goal.id, book.sessions)
  const parent = data.goals.find(g => g.id === goal.parent)
  const [ask, setAsk] = useState(!!confirm)
  const child = annual ? '月目标' : '计划'
  const month = annual && yearOf(goal.period) !== yearOf(book.day) ? goal.period + '-01' : book.day.slice(0, 7)
  const edit = () => book.open({ kind: 'writeGoal', period: goal.period, id: goal.id })
  const visit = () => book.go(annual ? 'year' : 'month', annual ? book.day : inMonth(goal.period, book.day, book.first))
  const art = picture(goal)
  async function toggle() {
    if (!goal.done && done < total && !ask) { setAsk(true); return }
    if (await book.apply({ kind: 'goal', goal: { ...goal, done: !goal.done } }, goal.done ? '已重新打开' : '已标为达成')) {
      setAsk(false)
      if (confirm) book.dismiss()
    }
  }
  return <div className="edit-stack">
    <div className="goal-top">
      <button type="button" className="task-check" role="checkbox" aria-label={'达成 · ' + goal.title}
        aria-checked={goal.done} onClick={() => void toggle()} disabled={book.locked || ask}>
        <span>{goal.done && <Check />}</span>
      </button>
      <h3 className="editing-name">{goal.title}</h3>
      <Button variant="ghost" aria-label="编辑目标" onClick={edit}><Pencil /></Button>
    </div>
    {ask && <div className="confirm-goal">
      <p>还有 {total - done} 项{child}没完成。仍要标为达成吗？关联内容会保留原状。</p>
      <div className="planner-actions">
        <Button variant="ghost" onClick={() => { if (confirm) book.dismiss(); else setAsk(false) }}>取消</Button>
        <Button variant="primary" onClick={() => void toggle()}>确认达成</Button>
      </div>
    </div>}
    {parent && <button className="parent-target" onClick={() => book.inspect(parent)}><CornerDownRight />{parent.title}</button>}
    {annual && art && <button className="goal-art" onClick={edit}><img alt="心愿配图" src={art} /></button>}
    {goal.note && <p className="goal-note">{goal.note}</p>}
    <div className="goal-summary-line">
      {goal.due && <button onClick={() => book.go('day', goal.due!)}><Flag />{md(goal.due)}截止</button>}
      {!goal.due && <small>未设期限</small>}
      {annual && !art && <button onClick={edit}><ImagePlus />添加配图</button>}
    </div>
    <div className="goal-summary-line">
      <span>{child}已完成 {done} / {total}</span><span><Clock3 />累计专注 {duration(elapsed)}</span>
    </div>
    <div className="schedule-rule">
      <h3>{annual ? '这一年的月目标' : '相关计划'}</h3><i className="rule" />
      <button className="write-plan" onClick={() => annual ?
        book.open({ kind: 'writeGoal', period: month, parent: goal.id }) :
        book.open({ kind: 'task', at: inMonth(goal.period, book.day, book.first), goal: goal.id })}>
        <Plus />添加{child}
      </button>
    </div>
    <div className="goal-children">
      {children.map(g => <div className="goal-child" key={g.id}>
        <button onClick={() => book.inspect(g)} className={g.done ? 'completed-goal' : ''}>{g.title}</button>
        <button onClick={() => book.go('month', inMonth(g.period, book.day, book.first))}>{Number(g.period.slice(5))} 月<ArrowUpRight /></button>
      </div>)}
      {!annual && items.map(t => <div className="goal-task" key={t.id}>
        <PlanLine item={t} /><small>{atLabel(t.at, book.today)}</small>
      </div>)}
      {!total && <p>还没关联{child}，想好了再添加。</p>}
    </div>
    <div className="planner-actions">
      <Button variant="ghost" onClick={() => book.open({ kind: 'link', id: goal.id })}><Link2 />关联已有{child}</Button>
      <span /><Button variant="secondary" onClick={visit}>回到{annual ? '年' : '月'}计划</Button>
    </div>
  </div>
}

export function LinkExisting({ goal }: { goal: Goal }) {
  const book = usePlanning()
  const { goals, entries } = book.data!
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState('')
  const annual = goal.period.length === 4
  const source = annual ? goals.filter(g => g.period.length === 7 && g.period.startsWith(goal.period))
    : [...entries].sort((a, b) => Number(b.at.startsWith(goal.period)) - Number(a.at.startsWith(goal.period)))
  const candidate = source.find(t => t.id === selected)
  const assigned = candidate && ('at' in candidate ? candidate.goal : candidate.parent)
  const prior = goals.find(g => g.id === assigned)
  const rows = source.filter(t => t.title.includes(query.trim()))
  async function assign() {
    if (!candidate) return
    const link = assigned === goal.id ? undefined : goal.id
    const message = link ? '已关联' : '已解除关联'
    const saved = 'at' in candidate
      ? await book.tasks([saveItem(candidate.id, candidate.at, candidate, link, candidate.at)], message)
      : await book.apply({ kind: 'goal', goal: { ...candidate, parent: link } }, message)
    if (saved) book.dismiss()
  }
  return <div className="edit-stack">
    <h3 className="editing-name">{goal.title}</h3>
    <Input type="search" aria-label="查找已有记录" placeholder={annual ? '查找月目标' : '查找本年、待安排或已关联的计划'}
      value={query} onChange={e => { setQuery(e.target.value); setSelected('') }} />
    <div className="choose-existing">
      {rows.map(t => {
        const linked = 'at' in t ? t.goal === goal.id : t.parent === goal.id
        const date = 'at' in t ? (t.at === weekKey(book.day) ? '本周未定日期' : atLabel(t.at, book.today)) : Number(t.period.slice(5)) + ' 月'
        return <button key={t.id} aria-pressed={selected === t.id} onClick={() => setSelected(t.id)}>
          <span>{t.title}<small>{date}{linked && ' · 已关联'}</small></span>
          {selected === t.id ? <Check /> : <ChevronRight />}
        </button>
      })}
      {!rows.length && <p>没有找到{annual ? '月目标' : '计划'}，可以返回新建。</p>}
    </div>
    {prior && prior.id !== goal.id && <p>确认后会解除与「{prior.title}」的关联。</p>}
    <div className="planner-actions"><Button variant="ghost" onClick={() => book.dismiss()}>取消</Button>
      <Button variant="primary" disabled={!selected || book.locked} onClick={() => void assign()}>
        {assigned === goal.id ? '解除关联' : '确认关联'}</Button>
    </div>
  </div>
}
