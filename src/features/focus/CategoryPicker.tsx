import { useState } from 'react'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, Plus, Tag } from 'lucide-react'
import { Button, Input } from '../../../controls/src/components/ui/fields'
import { categoryInk, categoryNames, totalGoal, unassigned, validCategory } from './statistics'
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

export function CategoryDot({ name, custom }: { name?: string; custom?: string[] }) {
  return <i className="subject-dot" aria-hidden style={{ backgroundColor: categoryInk(name, custom) }} />
}

function Options({ clock, value, onChange, goal, close }: Props & { close: () => void }) {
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
  return (
    <>
      <div className="subject-options">
        {[blank, ...items].map(option => (
          <button
            type="button" className="menu-item" key={option}
            aria-pressed={option === selected}
            disabled={clock.busy}
            onClick={() => void select(option === blank ? undefined : option)}
          >
            {goal && option === blank ? <Tag /> : <CategoryDot name={option} custom={clock.data.categories} />}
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
  const [open, setOpen] = useState(false)
  const { clock, label, value, placeholder = '分类', disabled } = props
  const caption = value ?? placeholder
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="ghost" className="subject-picker" aria-label={label + ' · ' + caption} title={label + ' · ' + caption}
          disabled={disabled || !clock.ready || clock.busy}>
          {value || placeholder === unassigned ? <CategoryDot name={value ?? undefined} custom={clock.data.categories} /> : <Tag />}
          <span>{caption}</span><ChevronDown />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="panel popover subject-menu" aria-label={label} sideOffset={6}
          collisionPadding={12} align="center" data-slot="popover-content"
          onKeyDown={e => e.stopPropagation()}>
          <Options {...props} close={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
