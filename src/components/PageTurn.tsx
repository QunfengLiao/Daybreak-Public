import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { shift } from '../features/plans/calendar'
import './turn.css'

export type TurnCommand = (direction: number | 'cover') => void
type TurnProps = {
  day: string
  first: string
  closed: boolean
  dated: boolean
  busy: boolean
  control: RefObject<TurnCommand | null>
  onVisit: (day: string) => void
  onPeel: (peel: boolean) => void
  preview: (day: string) => ReactNode
}

function bindTurn(
  leaf: HTMLElement,
  props: TurnProps,
  busy: () => boolean,
  visit: (day: string) => void,
  onReveal: (dir: number, dest: string | null) => void,
) {
  const paper = leaf.parentElement!
  let direction = 0
  let closing = false
  function target(dir: number) {
    if (props.closed) return props.day
    if (closing) return ''
    return dir < 0 && props.day === props.first ? '' : shift(props.day, dir)
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  let cover: HTMLElement | null = null
  let print: HTMLElement | null = null
  let width = 1
  let frame = 0
  let offset = 0
  let pointer:
    | { id: number; x: number; y: number; last: number; time: number; speed: number; held: boolean }
    | undefined
  let wheelTimer: ReturnType<typeof setTimeout>
  let track = 0
  let blockedUntil = 0

  const editable = 'input,textarea,select,[contenteditable],dialog,.day-alerts,[data-no-turn]'
  const blocked = () => busy() || document.querySelector('[role=dialog],[role=listbox]')
  function allowed(dir: number) {
    return !blocked() && (props.closed ? dir > 0 : dir < 0 || props.day < '2100-12-31')
  }

  function paint(value: number) {
    offset = Math.min(width, Math.max(0, value))
    const el = leaf
    const percent = offset / width
    if (reduced.matches) return
    if (cover) cover.style.clipPath = 'inset(0 ' + percent * 100 + '% 0 0)'
    // Let the top print travel with the paper. Its exposed edge stays
    // underneath the reveal while the destination print remains still.
    if (print) print.style.transform = 'translate3d(' + (-direction * offset * 0.14) + 'px,0,0)'
    const curl = Math.sin(Math.PI * percent)
    el.style.setProperty('--edge', 100 - 100 * percent + '%')
    el.style.setProperty('--curl', String(curl))
    el.style.setProperty('--move', width - offset + 'px')
    el.style.setProperty('--slant', curl * 3.5 + 'deg')
  }
  function begin(dir: number) {
    if (!allowed(dir)) return false
    cancelAnimationFrame(frame)
    frame = 0
    width = paper.clientWidth
    if (direction !== dir) {
      direction = dir
      const destination = target(dir)
      paper.classList.toggle('closing-book', !destination)
      onReveal(dir, destination)
      if (props.closed) {
        cover = paper.querySelector(':scope > .hardcover')
      } else if (!reduced.matches) {
        print = paper.querySelector(':scope > .page-contents .sea-border .bookplate')
      }
      paint(0)
    }
    return true
  }
  function clear() {
    if (pointer && paper.hasPointerCapture(pointer.id)) paper.releasePointerCapture(pointer.id)
    pointer = undefined
    track = 0
    clearTimeout(wheelTimer)
    cancelAnimationFrame(frame)
    frame = 0
    onReveal(0, null)
    direction = 0
    closing = false
    offset = 0
    if (cover) {
      cover.style.removeProperty('clip-path')
      cover = null
    }
    if (print) {
      print.style.removeProperty('transform')
      print = null
    }
    paper.classList.remove('turning', 'closing-book')
  }
  function settle(commit: boolean) {
    if (!direction) return
    const destination = target(direction)
    const from = offset
    const to = commit ? width : 0
    const duration = reduced.matches
      ? 0
      : 105 + ((props.closed || !destination ? 240 : 165) * Math.abs(to - from)) / width
    const start = performance.now()
    cancelAnimationFrame(frame)
    function step(now: number) {
      const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1
      if (t < 1) {
        paint(from + (to - from) * (1 - Math.pow(1 - t, 3)))
        frame = requestAnimationFrame(step)
      } else {
        const ok = commit && allowed(direction)
        clear()
        if (ok) visit(destination)
      }
    }
    step(start)
  }
  function turn(command: number | 'cover') {
    const dir = command === 'cover' ? -1 : command
    if (allowed(dir) && !pointer) {
      if (command === 'cover') {
        clear()
        closing = true
      }
      if (reduced.matches) {
        const destination = target(dir)
        clear()
        visit(destination)
      } else if (begin(dir)) settle(true)
    }
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary) {
      clear()
      return
    }
    if (e.button || blocked() || (e.target as Element).closest(editable + ',button,a,label,[role=checkbox],.note'))
      return
    if (e.pointerType === 'touch' && Math.min(e.clientX, innerWidth - e.clientX) < 17) return
    if (track) return
    pointer = {
      id: e.pointerId,
      x: e.clientX + offset * direction,
      y: e.clientY,
      last: e.clientX,
      time: e.timeStamp,
      speed: 0,
      held: false,
    }
  }
  function move(e: PointerEvent) {
    const p = pointer
    if (!p || p.id !== e.pointerId) return
    const dx = p.x - e.clientX
    const dy = Math.abs(e.clientY - p.y)
    if (!p.held) {
      if (Math.abs(dx) < 5 && dy < 5) return
      if (Math.abs(dx) < 1.18 * dy || !begin(Math.sign(dx))) {
        pointer = undefined
        return
      }
      p.held = true
      paper.setPointerCapture(p.id)
      paper.classList.add('turning')
    }
    if (e.cancelable) e.preventDefault()
    const dt = Math.max(1, e.timeStamp - p.time)
    p.speed = ((p.last - e.clientX) * direction) / dt
    p.last = e.clientX
    p.time = e.timeStamp
    paint(dx * direction)
  }
  function up(e: PointerEvent) {
    const p = pointer
    if (!p || p.id !== e.pointerId) return
    pointer = undefined
    if (!p.held) {
      if (props.closed && e.type === 'pointerup' && !direction && Math.hypot(p.x - e.clientX, p.y - e.clientY) < 5) turn(1)
      return
    }
    const velocity = e.timeStamp - p.time < 90 ? p.speed : 0
    settle(
      e.type === 'pointerup' && velocity > -0.42 && (offset > width * 0.22 || (velocity > 0.43 && offset > 26)),
    )
  }
  function wheel(e: WheelEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || pointer || blocked() || (e.target as Element).closest(editable))
      return
    const horizontal = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
    if (!horizontal || (!e.shiftKey && Math.abs(horizontal) < Math.abs(e.deltaY) * 1.25)) return
    if (e.cancelable) e.preventDefault()
    const now = performance.now()
    if (now < blockedUntil) {
      blockedUntil = now + 85
      return
    }
    const dx = horizontal * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? paper.clientWidth : 1)
    if (!track && !begin(Math.sign(dx))) return
    track += dx
    paint(Math.max(0, track * direction) * 1.35)
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => {
      const commit = track * direction >= Math.min(72, width * 0.115)
      track = 0
      blockedUntil = performance.now() + 150
      settle(commit)
    }, 85)
  }
  function key(e: KeyboardEvent) {
    if (
      blocked() ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.shiftKey ||
      e.defaultPrevented ||
      (e.target as Element)?.closest?.(editable)
    )
      return
    if (e.key === 'Escape') {
      clear()
      return
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.repeat) return
    e.preventDefault()
    const dir = e.key === 'ArrowRight' ? 1 : -1
    clear()
    turn(dir)
  }
  // Undated sections can close the book, but scrolling and arrow keys in
  // those sections must never change the planner's date.
  if (props.dated || props.closed) {
    paper.classList.add('turnable')
    paper.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    paper.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('keydown', key)
  }
  window.addEventListener('blur', clear)
  return {
    turn,
    destroy() {
      clear()
      paper.classList.remove('turnable')
      paper.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      paper.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', clear)
    },
  }
}

export default function PageTurn(props: TurnProps) {
  const ref = useRef<HTMLDivElement>(null)
  const callbacks = useRef(props)
  const [dest, setDest] = useState<string | null>(null)
  useLayoutEffect(() => {
    callbacks.current = props
  })
  useLayoutEffect(() => {
    const el = ref.current!
    const controller = bindTurn(
      el,
      props,
      () => callbacks.current.busy,
      (day) => callbacks.current.onVisit(day),
      (dir, day) => {
        el.classList.toggle('back', dir < 0)
        el.hidden = dir === 0
        if (props.closed) callbacks.current.onPeel(dir !== 0)
        else setDest(day)
      },
    )
    props.control.current = controller.turn
    return () => {
      props.control.current = null
      controller.destroy()
    }
  }, [props.day, props.first, props.closed, props.dated, props.control])
  return (
    <div ref={ref} hidden inert aria-hidden="true" className="turn-leaf">
      {dest !== null && <div className="reveal">{props.preview(dest)}</div>}
      <div className="curl" />
    </div>
  )
}
