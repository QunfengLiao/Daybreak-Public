import { useEffect, useRef, useState } from 'react'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Textarea } from '../../../controls/src/components/ui/fields'
import { SelectField } from '../../../controls/src/components/ui/layers'
import beacon from '../../assets/beacon.svg'
import { continuePlan, plans } from '../../platform/plans'
import { localDate, shift } from './calendar'
import type { Day } from './model'
import './tomorrow.css'

function Postmark({ day }: { day: string }) {
  return (
    <span className="postage" aria-hidden>
      <span><img src={beacon} alt="" draggable={false} /></span>
      <svg viewBox="0 0 100 68" fill="none" stroke="currentColor">
        <circle cx="34" cy="34" r="30" />
        <circle cx="34" cy="34" r="25" />
        <path d="M10 27h48M10 41h48M29 19h10M29 49h10M64 29q7 -5 15 0t16 0m-31 5q7 -5 15 0t16 0m-31 5q7 -5 15 0t16 0" />
        <text x="34" y="37.5" fontSize="9" textAnchor="middle" fill="currentColor" stroke="none">
          {day.slice(5).replace('-', ' · ')}
        </text>
      </svg>
    </span>
  )
}

type Props = { source: Day; close: () => void; next: () => void }

export default function Tomorrow({ source, close, next }: Props) {
  const day = shift(source.day, 1)
  const [target, setTarget] = useState<Day>()
  const [current, setCurrent] = useState(source)
  const [id, setId] = useState(source.plans.find((p) => !p.completed)?.id)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState('')
  const [duplicate, setDuplicate] = useState('')
  const [attempt, setAttempt] = useState(0)
  const field = useRef<HTMLTextAreaElement>(null)
  const mounted = useRef(true)
  const pending = current.plans.filter((p) => !p.completed)
  const labels = pending.map((p, i) => pending.filter((item) => item.title === p.title).length > 1
    ? p.title + '（第 ' + (i + 1) + ' 项）' : p.title)
  const chosen = pending.find((p) => p.id === id)
  const note = chosen ? notes[chosen.id] ?? chosen.note : ''
  const count = [...note.trim()].length
  const priority = target?.plans.find((p) => p.priority)
  const exists = chosen && (duplicate === chosen.id || target?.plans.some((p) => p.title === chosen.title))
  const date = localDate(day).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })

  useEffect(() => {
    mounted.current = true
    field.current?.focus({ preventScroll: true })
    field.current?.closest('form')?.scrollIntoView({ block: 'nearest' })
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    let active = true
    setProblem('')
    setTarget(undefined)
    void Promise.all([plans.read(source.day), plans.read(day)]).then(
      ([from, to]) => {
        if (!active) return
        setCurrent(from)
        setTarget(to)
      },
      () => { if (active) setProblem('暂时读不到计划，可以重新读取。') },
    )
    return () => { active = false }
  }, [day, source.day, source.revision, attempt])

  async function send() {
    if (saving || !chosen || !target || exists || count > 1000 || problem) return
    setSaving(true)
    try {
      await continuePlan({
        day: current.day, revision: current.revision, id: chosen.id,
        value: { nextRevision: target.revision, nextId: crypto.randomUUID(), note: note.trim() },
      })
      toast.success('明日重点已记下，今天的计划保持原样')
      if (mounted.current) next()
    } catch (error) {
      if (error === 'already_scheduled') setDuplicate(chosen.id)
      else setProblem(error === 'stale' || error === 'missing'
        ? '计划有更新，请重新读取后核对。' : '未能写入明天的计划，便签还在这里。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="tomorrow-letter"
      aria-label="留给明早的我"
      data-no-turn
      onSubmit={(e) => { e.preventDefault(); void send() }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229 || e.defaultPrevented || saving) return
        if (e.key === 'Escape' && !document.querySelector('[role=listbox]')) {
          e.stopPropagation()
          close()
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          if (!e.repeat) void send()
        }
      }}
    >
      <Postmark day={source.day} />
      <p className="address">{date}</p>
      <h2>留给明早的我</h2>
      {!!pending.length && (
        <SelectField
          className="picked-plan"
          label="明天接着做"
          icon={<Star fill="currentColor" />}
          options={labels}
          disabled={saving}
          value={chosen ? labels[pending.indexOf(chosen)] : ''}
          onChange={(name) => setId(pending[labels.indexOf(name)].id)}
        />
      )}
      <label htmlFor="tomorrow-note">明天从哪里接着做？</label>
      <Textarea
        id="tomorrow-note"
        rows={2}
        ref={field}
        placeholder="给明早的自己留一句话…"
        value={note}
        readOnly={saving || !chosen}
        aria-invalid={count > 1000}
        onChange={(e) => { if (chosen) setNotes({ ...notes, [chosen.id]: e.target.value }) }}
      />
      {!chosen && <p role="alert">这件事已完成或移除，请重新选择。</p>}
      {count > 1000 && <p role="alert">便签请控制在 1000 个字以内，当前 {count} 字。</p>}
      {problem ? (
        <p role="alert">{problem}<Button variant="ghost" onClick={() => setAttempt(attempt + 1)}>重新读取</Button></p>
      ) : exists ? (
        <p role="status">明天已有这件事，原计划和便签都会保留。</p>
      ) : priority && (
        <p role="status">原重点「{priority.title}」会留在明天的普通计划里。</p>
      )}
      <div className="letter-actions">
        <Button variant="ghost" disabled={saving} onClick={close}>取消</Button>
        {exists ? (
          <Button variant="primary" onClick={next}>查看明天</Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!target || !chosen || saving || !!problem || count > 1000}>
            {saving ? '正在记下…' : priority ? '更换明日重点' : '设为明日重点'}
          </Button>
        )}
      </div>
    </form>
  )
}
