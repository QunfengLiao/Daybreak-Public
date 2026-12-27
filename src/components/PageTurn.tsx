import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { spring } from 'motion'
import { adjacent, canFlip, type Period } from '../features/schedule/model'
import { turnSurface } from './turnSurface'
import './turn.css'

export type TurnCommand = (direction: number | 'cover' | 'today') => void
type TurnProps = {
  period?: Period
  day: string
  first: string
  closed: boolean
  dated: boolean
  busy: boolean
  control: RefObject<TurnCommand | null>
  onVisit: (day: string, viaCard: boolean) => void
  onPeel: (peel: boolean, viaCard: boolean) => void
  preview: (day: string) => ReactNode
}

function bindTurn(
  leaf: HTMLElement,
  props: TurnProps,
  busy: () => boolean,
  visit: TurnProps['onVisit'],
  onReveal: (dir: number, dest: string | null, viaCard: boolean) => void,
) {
  const paper = leaf.parentElement!
  let direction = 0
  let closing = false
  let viaCard = false
  function target(dir: number) {
    if (props.closed) return props.day
    if (closing) return ''
    return adjacent(props.day, props.first, props.period ?? 'day', dir)
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  let surface: ReturnType<typeof turnSurface> | undefined
  let grip = 0
  let width = 1
  let frame = 0
  let offset = 0
  let pointer:
    | { id: number; x: number; y: number; last: number; time: number; speed: number; held: boolean }
    | undefined
  let wheelTimer: ReturnType<typeof setTimeout>
  let track: number | undefined
  let blockedUntil = 0

  const editable = 'input,textarea,select,[contenteditable],dialog,.day-alerts,[data-no-turn]'
  const blocked = () => busy() || document.querySelector('[role=dialog],[role=listbox],[data-moving-task]')
  function allowed(dir: number) {
    return !blocked() && (props.closed ? dir > 0 : dir < 0 || canFlip(props.day, props.period ?? 'day'))
  }

  function paint(value: number) {
    offset = Math.min(width, Math.max(0, value))
    surface?.paint(offset / width, grip)
  }
  function begin(dir: number, y?: number) {
    if (!allowed(dir)) return false
    cancelAnimationFrame(frame)
    frame = 0
    if (direction !== dir) {
      if (direction) clear()
      const box = paper.getBoundingClientRect()
      width = Math.max(1, box.width)
      grip = y === undefined ? 0 : Math.min(1, Math.max(-1, 2 * (y - box.top) / box.height - 1))
      direction = dir
      const destination = target(dir)
      if (!reduced.matches) {
        const kind = props.closed ? 'open' : !destination ? 'close'
          : matchMedia('(max-width:820px)').matches ? 'single' : 'spread'
        surface = turnSurface(leaf, kind, dir, width)
        onReveal(dir, destination, viaCard)
      }
      // The jacket may sit above a postcard or beside it. Pick up the
      // actual distance from the resting fore-edge to the open left edge.
      if (props.closed && surface) width = surface.travel
      paint(0)
    }
    return true
  }
  function reset(keepPrint = false) {
    if (pointer && paper.hasPointerCapture(pointer.id)) paper.releasePointerCapture(pointer.id)
    pointer = undefined
    track = undefined
    clearTimeout(wheelTimer)
    cancelAnimationFrame(frame)
    frame = 0
    if (surface) {
      surface.destroy()
      surface = undefined
      if (!keepPrint) onReveal(0, null, false)
    }
    direction = 0
    closing = false
    viaCard = false
    offset = 0
    paper.classList.remove('turning')
  }
  const clear = () => reset()
  function settle(commit: boolean, velocity = 0) {
    if (!direction) return
    const destination = target(direction)
    const fromCard = viaCard
    const from = offset
    const to = commit ? width : 0
    const distance = Math.abs(to - from) / width
    const closingCover = commit && !destination
    const duration = closingCover ? Math.max(125, 610 * distance / (1 + Math.max(0, velocity) / 5))
      : props.closed ? 105 + 240 * distance : 270
    const release = spring({ keyframes: [from, to], velocity: velocity * 1000,
      stiffness: 590, damping: 42, mass: .75 })
    const start = performance.now()
    cancelAnimationFrame(frame)
    function step(now: number) {
      const elapsed = Math.max(0, now - start)
      const t = elapsed / duration
      if (t < 1 && !reduced.matches && surface && Math.abs(to - offset) > .5) {
        // The binding carries its own timing through contact and landing.
        // A loose page takes its speed from the hand instead.
        if (closingCover) paint(from + (to - from) * t)
        else if (props.closed) paint(from + (to - from) * (1 - Math.pow(1 - t, 3)))
        else paint(release.next(elapsed).value)
        frame = requestAnimationFrame(step)
      } else {
        if (!commit || !allowed(direction)) return clear()
        // Commit the navigation in this paint. Otherwise removing the moving
        // faces can expose the previous spread for one frame.
        flushSync(() => {
          reset(!!destination && !props.closed && !reduced.matches)
          visit(destination, fromCard)
        })
      }
    }
    step(start)
  }
  function turn(command: Parameters<TurnCommand>[0]) {
    const dir = command === 'cover' ? -1 : command === 'today' ? 1 : command
    if (allowed(dir) && !pointer) {
      if (direction && target(direction) === (command === 'cover' ? '' : target(dir))) return
      if (command === 'cover') {
        clear()
        closing = true
      }
      viaCard = command === 'today'
      if (reduced.matches) {
        const destination = target(dir)
        clear()
        visit(destination, command === 'today')
      } else if (begin(dir)) settle(true)
    }
  }
  function down(e: PointerEvent) {
    if (!props.dated && !props.closed && !frame) return
    if (!e.isPrimary) {
      clear()
      return
    }
    if (e.button || blocked() || (e.target as Element).closest(editable + ',button,a,label,[role=checkbox],.note'))
      return
    if (e.pointerType === 'touch' && Math.min(e.clientX, innerWidth - e.clientX) < 17) return
    if (track !== undefined) return
    if (frame) {
      cancelAnimationFrame(frame)
      frame = 0
      paper.setPointerCapture(e.pointerId)
      paper.classList.add('turning')
    }
    pointer = {
      id: e.pointerId,
      x: e.clientX + offset * direction,
      y: e.clientY,
      last: e.clientX,
      time: e.timeStamp,
      speed: 0,
      held: !!direction,
    }
  }
  function move(e: PointerEvent) {
    const p = pointer
    if (!p || p.id !== e.pointerId) return
    const dx = p.x - e.clientX
    const dy = Math.abs(e.clientY - p.y)
    if (!p.held) {
      if (Math.abs(dx) < 5 && dy < 5) return
      if (Math.abs(dx) < 1.18 * dy || !begin(Math.sign(dx), p.y)) {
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
    const velocity = e.timeStamp - p.time < 90 ? Math.max(-3, Math.min(3, p.speed)) : 0
    const commit = e.type === 'pointerup' && velocity > -0.42 &&
      (offset > width * 0.22 || (velocity > 0.43 && offset > 26))
    settle(commit, commit ? Math.max(0, velocity) : Math.min(0, velocity))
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
    if (track === undefined) {
      if (!begin(Math.sign(dx), e.clientY)) return
      track = direction * offset / 1.35
    }
    track += dx
    paint(Math.max(0, track * direction) * 1.35)
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => {
      const commit = (track ?? 0) * direction >= Math.min(72, width * 0.115)
      track = undefined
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
    if ((!props.dated && !props.closed) || !['ArrowLeft', 'ArrowRight'].includes(e.key) || e.repeat) return
    e.preventDefault()
    const dir = e.key === 'ArrowRight' ? 1 : -1
    clear()
    turn(dir)
  }
  // Undated sections can close the book, but scrolling and arrow keys in
  // those sections must never change the planner's date.
  paper.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move, { passive: false })
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  if (props.dated || props.closed) {
    paper.classList.add('turnable')
    paper.addEventListener('wheel', wheel, { passive: false })
  }
  reduced.addEventListener('change', clear)
  window.addEventListener('keydown', key)
  window.addEventListener('resize', clear)
  window.addEventListener('blur', clear)
  return {
    turn,
    destroy() {
      clear()
      reduced.removeEventListener('change', clear)
      paper.classList.remove('turnable')
      paper.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      paper.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', clear)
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
  // Keep the already printed destination on top until the editable page
  // has finished reading. Errors must be visible too, never hidden behind it.
  useLayoutEffect(() => {
    const leaf = ref.current!
    if (dest === null || leaf.dataset.turn) return
    function finish() {
      leaf.hidden = true
      setDest(null)
    }
    if (dest !== props.day) return finish()
    if (props.busy) return
    const journal = leaf.parentElement!.querySelector(':scope > .page-contents .chapter:not([hidden]) .journal-page')
    if (journal?.getAttribute('aria-busy') !== 'true') return finish()
    const observer = new MutationObserver(finish)
    observer.observe(journal, { attributes: true, attributeFilter: ['aria-busy'] })
    return () => observer.disconnect()
  }, [dest, props.day, props.busy])
  useLayoutEffect(() => {
    const el = ref.current!
    const controller = bindTurn(
      el,
      props,
      () => callbacks.current.busy,
      (day, viaCard) => callbacks.current.onVisit(day, viaCard),
      (dir, day, viaCard) => {
        el.hidden = dir === 0
        if (props.closed) callbacks.current.onPeel(dir !== 0, viaCard)
        else setDest(day)
      },
    )
    props.control.current = controller.turn
    return () => {
      props.control.current = null
      controller.destroy()
    }
  }, [props.day, props.first, props.closed, props.dated, props.period, props.control])
  return (
    <div ref={ref} hidden inert aria-hidden="true" className="turn-leaf">
      <div className="reveal">{dest !== null && props.preview(dest)}</div>
      <div className="turn-wash" />
      <div className="shadow-clip"><div className="turn-shadow" /></div>
      <div className="turn-panel"><div className="turn-print" /><div className="turn-light" /></div>
      <div className="turn-rim" />
      <div className="turn-stack" />
      <i className="ribbon" />
    </div>
  )
}
