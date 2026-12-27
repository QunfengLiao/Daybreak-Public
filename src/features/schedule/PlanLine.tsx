import { useEffect, useRef, type MouseEvent as ReactClick, type PointerEvent as ReactPointer } from 'react'
import { CalendarPlus, Check, CornerDownRight, GripVertical, Plus } from 'lucide-react'
import { CategoryDot } from '../focus/CategoryPicker'
import { usePlanning } from './useSchedule'
import type { Entry } from './model'

// Pointer events work in WebView2 and on touchscreens where HTML drag/drop
// may initiate a native file drag. Only the grip owns the gesture on touch.
function useDrag(item: Entry) {
  const book = usePlanning()
  const release = useRef<() => void>(undefined)
  const moved = useRef(false)
  useEffect(() => () => release.current?.(), [item.id, item.at])
  function start(e: ReactPointer<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || book.locked || !book.ready || item.completed) return
    moved.current = false
    const handle = e.currentTarget
    if (!handle.classList.contains('move-grip') && e.pointerType !== 'mouse') return
    const page = handle.closest<HTMLElement>('.schedule-spread')
    if (!page || page.hasAttribute('data-moving-task')) return
    const origin = handle.closest<HTMLElement>('[data-task]')
    const x = e.clientX, y = e.clientY, pointer = e.pointerId
    const viewport = page.closest<HTMLElement>('.chapter')
    let card: HTMLElement | undefined
    let target: HTMLElement | null = null
    let cx = x, cy = y, frame = 0
    function showDrop() {
      const zone = document.elementFromPoint(cx, cy)?.closest<HTMLElement>('[data-receive]')
      const next = zone && page!.contains(zone) && zone.dataset.receive !== item.at ? zone : null
      if (next === target) return
      target?.removeAttribute('data-over')
      target = next
      target?.setAttribute('data-over', '')
    }
    function paint() {
      frame = 0
      if (!card) return
      card.style.transform = 'translate3d(' + (cx + 10) + 'px,' + (cy - 23) + 'px,0) rotate(-2deg)'
      showDrop()
      if (!viewport || viewport.scrollHeight <= viewport.clientHeight) return
      const box = viewport.getBoundingClientRect()
      const dy = cy < box.top + 42 ? -9 : cy > box.bottom - 42 ? 9 : 0
      const before = viewport.scrollTop
      viewport.scrollTop += dy
      if (before !== viewport.scrollTop) frame = requestAnimationFrame(paint)
    }
    function track(event: PointerEvent) {
      if (event.pointerId !== pointer) return
      cx = event.clientX
      cy = event.clientY
      if (!card) {
        if (Math.hypot(cx - x, cy - y) < 5) return
        moved.current = true
        page!.setAttribute('data-moving-task', '')
        origin?.setAttribute('data-lifted', '')
        card = document.createElement('span')
        card.className = 'schedule-float'
        card.textContent = item.title
        card.setAttribute('aria-hidden', 'true')
        document.body.append(card)
      }
      if (!frame) frame = requestAnimationFrame(paint)
    }
    function stop() {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', track)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      window.removeEventListener('blur', stop)
      window.removeEventListener('keydown', key, true)
      handle.removeEventListener('lostpointercapture', stop)
      if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer)
      target?.removeAttribute('data-over')
      origin?.removeAttribute('data-lifted')
      page!.removeAttribute('data-moving-task')
      card?.remove()
      release.current = undefined
    }
    function end(event: PointerEvent) {
      if (event.pointerId !== pointer) return
      cx = event.clientX
      cy = event.clientY
      showDrop()
      const at = target?.dataset.receive
      stop()
      if (card && at && event.type === 'pointerup') void book.place(item, at)
    }
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        stop()
      }
    }
    release.current = stop
    handle.setPointerCapture(pointer)
    handle.addEventListener('lostpointercapture', stop)
    window.addEventListener('pointermove', track)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    window.addEventListener('blur', stop)
    window.addEventListener('keydown', key, true)
  }
  return { onPointerDown: start, consume: (click: ReactClick) => {
    // A cancelled drag may never dispatch a click. Never eat the next keyboard activation.
    const result = click.detail > 0 && moved.current
    moved.current = false
    return result
  } }
}

export function AddPlan({ at, label = '添加计划', compact = false, goal }: {
  at: string; label?: string; compact?: boolean; goal?: string
}) {
  const book = usePlanning()
  return <button type="button" className={'write-plan' + (compact ? ' compact' : '')}
    disabled={book.locked || !book.ready} aria-label={label} title={label}
    onClick={() => book.open({ kind: 'task', at, goal })}>
    <Plus />{!compact && <span>{label}</span>}
  </button>
}

export function PlanLine({ item, drag = false, mini = false, hint = false, assign = false }: {
  item: Entry; drag?: boolean; mini?: boolean; hint?: boolean; assign?: boolean
}) {
  const book = usePlanning()
  const gesture = useDrag(item)
  const goal = item.goal && book.data?.goals.find(g => g.id === item.goal)
  const disabled = book.locked || !book.ready
  function arrange(click: ReactClick) {
    if (!gesture.consume(click)) book.open({ kind: 'arrange', item })
  }
  return (
    <div className={'schedule-item' + (mini ? ' micro' : '')} data-task={item.id}
      data-done={item.completed || undefined}>
      {drag && !mini && (item.completed ? <i className="grip-blank" /> :
        <button className="move-grip" type="button" aria-label={'移动 · ' + item.title}
          title="拖动改期，或点按选择日期" disabled={disabled} data-no-turn
          onPointerDown={gesture.onPointerDown} onClick={arrange}><GripVertical /></button>)}
      <button className="task-check" type="button" role="checkbox" aria-checked={item.completed}
        aria-label={item.title} disabled={disabled} onClick={() => void book.check(item)}>
        <span>{item.completed && <Check />}</span>
      </button>
      <button type="button" title={item.title} aria-label={'编辑 · ' + item.title}
        className="task-copy" disabled={disabled} onPointerDown={drag ? gesture.onPointerDown : undefined}
        onClick={click => { if (!gesture.consume(click)) book.open({ kind: 'task', at: item.at, item }) }}>
        <span>{item.title}</span>
        {hint && (goal || item.category) && <small>
          {goal ? <><CornerDownRight />{goal.title}</> : <><CategoryDot name={item.category} inks={book.clock.data} />{item.category}</>}
        </small>}
      </button>
      {assign && !item.completed && <button className="slot-plan" aria-label={'安排 · ' + item.title}
        type="button" disabled={disabled} onClick={arrange}><CalendarPlus /><span>安排</span></button>}
    </div>
  )
}
