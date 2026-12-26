import { useRef, useState } from 'react'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, ChevronLeft, Pencil, Plus, SlidersHorizontal, Tag, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input } from '../../../controls/src/components/ui/fields'
import { categoryInk, categoryNames, inkColor, inkNames, inkOf, totalGoal, unassigned, validCategory, type Palette } from './statistics'
import { duration } from './timer'
import type { useFocus } from './useFocus'
import './category.css'

type Clock = ReturnType<typeof useFocus>
interface Props {
  clock: Clock
  label: string
  // A goal with no category covers all work. Null means no goal picked yet.
  value?: string | null
  placeholder?: string
  disabled?: boolean
  goal?: boolean
  onChange: (name?: string) => void | Promise<boolean>
}

export function CategoryDot({ name, inks }: { name?: string; inks?: Palette }) {
  return <i className="subject-dot" aria-hidden style={{ backgroundColor: categoryInk(name, inks) }} />
}

type Mode = 'pick' | 'manage' | { from: string; remove: boolean }

function CategoryEditor({ clock, mode, items, back, close }: {
  clock: Clock; mode: Exclude<Mode, string>; items: string[]; back: () => void; close: () => void
}) {
  const { from, remove } = mode
  const original = inkOf(from, clock.data)
  const [ink, setInk] = useState(original)
  const choices = inkNames.map((label, code) => ({ label, code }))
  if (original >= choices.length) choices.unshift({ label: '原色', code: original })
  const [text, setText] = useState(from)
  const [failed, setFailed] = useState(false)
  const to = text.trim()
  const duplicate = from !== to && items.includes(to)
  const problem = duplicate ? '已有同名分类' : !validCategory(to)
    ? [...to].length > 20 ? '分类名最多 20 个字' : '请换个分类名' : ''
  const disabled = clock.busy || !clock.ready || (!remove && (!!problem || (from === to && ink === original)))
  const hasGoal = clock.data.goals?.some(goal => goal.category === from)
  const records = remove ? clock.data.records.filter(item => item.category === from) : []
  async function confirm() {
    if (disabled) return
    if (!await clock.manageCategory({ from, to: remove ? undefined : to }, ink)) return setFailed(true)
    close()
    toast.success(remove ? '已删除分类，记录已保留' : '分类已更新', { id: 'category-edit' })
  }
  return (
    <div className="subject-editor">
      <h3>{remove ? '删除「' + from + '」？' : '编辑分类'}</h3>
      {!remove && <Input autoFocus value={text} aria-label="分类名称" autoComplete="off"
        onFocus={event => event.target.select()} onChange={e => setText(e.target.value)}
        aria-invalid={!!problem}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault()
            void confirm()
          }
        }} />}
      {!remove && <div className="subject-inks" role="group" aria-label="分类颜色">
        {choices.map(({ code, label }) => (
          <button type="button" key={code} aria-label={'颜色 · ' + label} title={label} aria-pressed={ink === code}
            disabled={clock.busy} style={{ color: inkColor(code) }} onClick={() => setInk(code)}>
            <span />
          </button>
        ))}
      </div>}
      {remove ? (
        <>
          {!!records.length && <p className="subject-affected">
            {records.length} 次专注 · {duration(records.reduce((ms, item) => ms + item.elapsedMs, 0)).trim()}
          </p>}
          <p>相关计划和专注记录将转为「未分类」，时长保留。{hasGoal && '此分类的每周目标和历史目标将一并移除。'}</p>
        </>
      ) : problem ? <small role="alert">{problem}</small> : <p>同步更新计划、专注记录和每周目标。</p>}
      {failed && <small role="alert">{clock.error || '这次未能保存，请重试。'}</small>}
      <div className="subject-actions">
        <Button variant="ghost" autoFocus={remove} disabled={clock.busy} onClick={back}>取消</Button>
        <Button variant="primary" className={remove ? 'erase-subject' : ''} disabled={disabled}
          onClick={() => void confirm()}>{remove ? '确认删除' : '保存分类'}</Button>
      </div>
    </div>
  )
}

function Options({ clock, value, onChange, goal, close, mode, setMode }: Props & {
  close: () => void; mode: Mode; setMode: (mode: Mode) => void
}) {
  const [name, setName] = useState('')
  const [failed, setFailed] = useState(false)
  const items = categoryNames(clock.data)
  if (value && !items.includes(value)) items.push(value)
  const trimmed = name.trim()
  const valid = validCategory(trimmed)
  const exists = items.includes(trimmed)
  const blank = goal ? totalGoal : unassigned
  const selected = value === undefined ? blank : value
  async function select(next?: string) {
    setFailed(false)
    if (next === value) return close()
    if (next && !items.includes(next) && !(await clock.addCategory(next))) return setFailed(true)
    if (await onChange(next) === false) return setFailed(true)
    close()
  }
  if (mode === 'manage') return (
    <>
      <div className="subject-bar">
        <Button variant="ghost" aria-label="返回选择分类" autoFocus onClick={() => setMode('pick')}><ChevronLeft />返回</Button>
        <strong>管理分类</strong>
      </div>
      <div className="subject-options subject-manager">
        {items.map(from => (
          <div key={from} className="subject-entry">
            <button type="button" className="menu-item" aria-label={'编辑分类 · ' + from} title="编辑名称和颜色"
              disabled={clock.busy} onClick={() => setMode({ from, remove: false })}>
              <CategoryDot name={from} inks={clock.data} />
              <span>{from}</span>
              <Pencil />
            </button>
            <Button variant="ghost" className="remove-subject" aria-label={'删除分类 · ' + from} title="删除分类"
              disabled={clock.busy} onClick={() => setMode({ from, remove: true })}><Trash2 /></Button>
          </div>
        ))}
      </div>
    </>
  )
  if (mode !== 'pick') return <CategoryEditor clock={clock} mode={mode} items={items}
    back={() => setMode('manage')} close={close} />
  return (
    <>
      {!!items.length && <div className="subject-bar">
        <strong>选择分类</strong>
        <Button variant="ghost" onClick={() => setMode('manage')}><SlidersHorizontal />管理分类</Button>
      </div>}
      <div className="subject-options">
        {[blank, ...items].map(option => (
          <button
            type="button" className="menu-item" key={option}
            aria-pressed={option === selected}
            disabled={clock.busy}
            onClick={() => void select(option === blank ? undefined : option)}
          >
            {goal && option === blank ? <Tag /> : <CategoryDot name={option} inks={clock.data} />}
            <span>{option}</span>
            {option === selected && <Check />}
          </button>
        ))}
      </div>
      <div className="new-subject">
        <Input
          value={name} placeholder="新建分类" aria-label="新分类名称" autoComplete="off"
          onChange={e => setName(e.target.value)}
          aria-invalid={!!trimmed && !valid}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault()
              if (valid && !clock.busy) void select(trimmed)
            }
          }}
        />
        <Button variant="ghost" disabled={!valid || clock.busy} aria-label={exists ? '选择已有分类' : '添加分类'}
          onClick={() => void select(trimmed)}>{exists ? <Check /> : <Plus />}</Button>
      </div>
      {trimmed && !valid && <small role="alert">{[...trimmed].length > 20 ? '分类名最多 20 个字' : '请换个分类名'}</small>}
      {failed && <small role="alert">{clock.error || '未能保存，请重试。'}</small>}
    </>
  )
}

export function CategoryPicker(props: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [side, setSide] = useState<'top' | 'bottom'>('bottom')
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('pick')
  const { clock, label, value, placeholder = '分类', disabled } = props
  const caption = value ?? placeholder
  return (
    <Popover.Root open={open} onOpenChange={next => {
      if (next) {
        toast.dismiss('category-edit')
        setMode('pick')
        // Keep the shorter rename/confirmation view on the same side as the list.
        const box = trigger.current?.getBoundingClientRect()
        setSide(box && box.top > innerHeight - box.bottom ? 'top' : 'bottom')
      }
      setOpen(next)
    }}>
      <Popover.Trigger asChild>
        <Button ref={trigger} variant="ghost" className="subject-picker" aria-label={label + ' · ' + caption} title={label + ' · ' + caption}
          disabled={disabled || !clock.ready || clock.busy}>
          {value || placeholder === unassigned ? <CategoryDot name={value ?? undefined} inks={clock.data} /> : <Tag />}
          <span>{caption}</span><ChevronDown />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="panel popover subject-menu" aria-label={mode === 'pick' ? label : '管理分类'} sideOffset={6}
          collisionPadding={12} align="start" side={side} data-slot="popover-content"
          onEscapeKeyDown={e => {
            if (mode === 'pick') return
            e.preventDefault()
            if (!clock.busy) setMode(mode === 'manage' ? 'pick' : 'manage')
          }}
          onKeyDown={e => e.stopPropagation()}>
          <Options {...props} close={() => setOpen(false)} mode={mode} setMode={setMode} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
