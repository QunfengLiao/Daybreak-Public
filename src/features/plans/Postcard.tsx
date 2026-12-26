import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Heart, Maximize2, Minimize2, RotateCw } from 'lucide-react'
import { photoStyle } from '../skins/appearance'
import { reel } from '../postcards/gallery'
import { usePostcards } from '../postcards/Postcards'
import { weekPair } from '../postcards/week'
import Album from '../postcards/Album'
import '../postcards/album.css'

function bindStrip(
  strip: { current: HTMLDivElement },
  initial: number,
  length: number,
  select: (n: number) => void,
) {
  let index = 0
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let finger:
    | { id: number; x: number; y: number; last: number; time: number; speed: number; dragging: boolean }
    | undefined

  let wheelTime = 0
  let delta = 0
  let moved = false
  function show(i: number, smooth = true) {
    const root = strip.current
    if (!root) return
    index = Math.min(length - 1, Math.max(0, i))
    root.scrollTo({ left: index * root.clientWidth, behavior: smooth && !reduced.matches ? 'smooth' : 'instant' })
  }
  function advance(dir: number) {
    show((index + dir + length) % length)
    select(index)
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button || !strip.current) return
    const root = strip.current
    root.setPointerCapture(e.pointerId)
    root.scrollTo({ left: root.scrollLeft, behavior: 'instant' })
    finger = {
      id: e.pointerId,
      x: e.clientX + root.scrollLeft - index * root.clientWidth,
      y: e.clientY,
      last: e.clientX,
      time: e.timeStamp,
      speed: 0,
      dragging: false,
    }
  }
  function move(e: PointerEvent) {
    const p = finger,
      root = strip.current
    if (!p || p.id !== e.pointerId || !root) return
    const dx = p.x - e.clientX
    if (!p.dragging) {
      if (Math.abs(dx) < 5) return
      if (Math.abs(dx) < Math.abs(p.y - e.clientY)) {
        finger = undefined
        show(index)
        return
      }
      p.dragging = true
    }
    p.speed = (p.last - e.clientX) / Math.max(1, e.timeStamp - p.time)
    p.time = e.timeStamp
    p.last = e.clientX
    root.scrollLeft = root.clientWidth * index + dx
  }
  function release(e: PointerEvent) {
    const p = finger,
      root = strip.current
    if (!p || p.id !== e.pointerId || !root) return
    finger = undefined
    const dx = p.x - e.clientX
    const velocity = e.timeStamp - p.time < 90 ? p.speed : 0
    if (e.type !== 'pointerup') show(index)
    else if (!p.dragging && Math.abs(e.clientY - p.y) < 6) advance(1)
    else if (Math.abs(dx) > 0.24 * root.clientWidth || (Math.abs(dx) > 12 && velocity * Math.sign(dx) > 0.35))
      advance(Math.sign(dx))
    else show(index)
  }
  function wheel(e: WheelEvent) {
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
    if (e.ctrlKey || e.metaKey || !dx || (!e.shiftKey && Math.abs(dx) < 1.25 * Math.abs(e.deltaY))) return
    e.preventDefault()
    if (e.timeStamp - wheelTime > 150) {
      delta = 0
      moved = false
    }
    wheelTime = e.timeStamp
    delta += dx * (e.deltaMode === 1 ? 16 : 1)
    if (!moved && Math.abs(delta) > 24) {
      advance(Math.sign(delta))
      moved = true
    }
  }

  const root = strip.current
  function keyDown(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    advance(e.key === 'ArrowLeft' ? -1 : 1)
  }
  show(initial, false)
  const resize = new ResizeObserver(() => show(index, false))
  resize.observe(root)
  root.addEventListener('pointerdown', down)
  root.addEventListener('pointermove', move)
  root.addEventListener('pointerup', release)
  root.addEventListener('pointercancel', release)
  root.addEventListener('lostpointercapture', release)
  root.addEventListener('keydown', keyDown)
  root.addEventListener('wheel', wheel, { passive: false })
  return {
    advance,
    sync(n: number) { if (n !== index) show(n, false) },
    destroy() {
      resize.disconnect()
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerup', release)
      root.removeEventListener('pointercancel', release)
      root.removeEventListener('lostpointercapture', release)
      root.removeEventListener('keydown', keyDown)
      root.removeEventListener('wheel', wheel)
    },
  }
}

export default function Postcard({ day, preview, proof, backdrop }: {
  day: string; preview: boolean; proof: boolean; backdrop: boolean
}) {
  const shelf = usePostcards()
  const { remember, ready, today, previewing } = shelf
  const [view, browse] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const docked = backdrop && (!expanded || proof || preview)
  const weeks = weekPair(shelf, day)
  const continuous = weeks.length > 1 && weeks[0].name === weeks[1].name && !weeks.some(w => w.once)
  const strip = useRef<HTMLDivElement>(null)
  const actions = useRef<ReturnType<typeof bindStrip>>(null)
  const selected = shelf.current(day)
  const slides = reel(shelf, day, selected)
  const ids = slides.map(p => p.id)
  const list = ids.join(',')
  const index = selected ? ids.indexOf(selected.id) : 0
  const liked = !!selected && !!shelf.state.favorites[selected.id]
  const note = shelf.note(day, selected)
  const fetching = !ready || shelf.downloading

  // The modal blocks scrolling on narrow layouts where the photo is below
  // the agenda. Bring it into view and restore the original reading position.
  useLayoutEffect(() => {
    if (!proof) return
    const figure = strip.current!.closest('figure')!
    const subject = figure.closest('.print-leaf')?.querySelector('.paper-imprint') ?? figure
    const chapter = figure.closest<HTMLElement>('.chapter')!
    const start = chapter.scrollTop
    chapter.dataset.photoProof = ''
    const observer = new ResizeObserver(() => {
      const card = subject.getBoundingClientRect()
      const bounds = chapter.getBoundingClientRect()
      const bottom = Math.min(bounds.bottom, window.innerHeight - 94)
      if (card.bottom > bottom) chapter.scrollTop += card.bottom - bottom
      else if (card.top < bounds.top) chapter.scrollTop += card.top - bounds.top - 12
    })
    observer.observe(subject)
    observer.observe(figure.closest('.day-plans')!)
    observer.observe(chapter)
    return () => {
      observer.disconnect()
      delete chapter.dataset.photoProof
      chapter.scrollTop = start
    }
  }, [proof, backdrop])

  const recorded = shelf.state.history[day]
  // A temporary stand-in must never become the permanent yearbook entry.
  useEffect(() => {
    if (!preview && !previewing && ready && day <= today && selected && note !== 'cached' && recorded !== selected.id) {
      remember(day, selected.id)
    }
  }, [preview, previewing, ready, today, day, remember, recorded, selected, note])

  useLayoutEffect(() => {
    if (preview || ids.length < 2) {
      actions.current = null
      strip.current?.scrollTo({ left: index * strip.current.clientWidth, behavior: 'instant' })
      return
    }
    const controller = bindStrip({ current: strip.current! }, index, ids.length, n => {
      remember(day, ids[n], true)
    })
    actions.current = controller
    return controller.destroy
  }, [preview, day, list, remember])

  useLayoutEffect(() => {
    if (!preview) actions.current?.sync(index)
  }, [index, day, preview])

  return (
    <div className="postcard-stage" data-docked={docked ? '' : undefined}>
      <figure className="postcard" data-print-mode={selected?.position?.presentation?.mode}
        data-no-turn aria-label="每日明信片" aria-roledescription="轮播图">
        <div ref={strip} className="picture-strip" role={selected ? 'button' : undefined} tabIndex={preview || !selected ? -1 : 0} aria-label={selected ? '换一张图片' : undefined} aria-disabled={selected ? slides.length < 2 : undefined}>
          {!selected && <div className="photo-empty" role="status">
            <Camera aria-hidden />
            <strong>{fetching ? '正在取图…' : '暂无缓存照片'}</strong>
            {!fetching && <button type="button" disabled={preview} onClick={shelf.retry}><RotateCw />重新取图</button>}
          </div>}
          {slides.map((p, i) => p.position ? (
            <span className="personal-print" key={p.id} aria-hidden={i !== index}>
              <img src={p.src} style={photoStyle(p.position)} alt={p.title} draggable={false} />
            </span>
          ) : (
            <img key={p.id} src={p.src} alt={p.title} draggable={false} aria-hidden={i !== index}
              loading={i === index || Math.abs(i - index) < 2 ? 'eager' : 'lazy'} />
          ))}
        </div>
        {note && <span className="picture-note">{{ chosen: '本日自选', archive: '已记录', cached: '暂用缓存' }[note]}</span>}
        <figcaption>
          <button aria-label="上一张" disabled={slides.length < 2} onClick={() => actions.current?.advance(-1)}><ChevronLeft /></button>
          <Album day={day} print={selected} weeks={weeks} view={view} browse={browse} />
          {selected && <button className="like-print" aria-label={liked ? '取消收藏明信片' : '收藏明信片'} aria-pressed={liked}
            onClick={() => shelf.favorite(day, selected.id)}><Heart fill={liked ? 'currentColor' : 'none'} /></button>}
          <button aria-label="下一张" disabled={slides.length < 2} onClick={() => actions.current?.advance(1)}><ChevronRight /></button>
          {backdrop && (
            <button className="expand-print" aria-expanded={!docked}
              aria-label={docked ? '展开明信片' : '收起明信片'} title={docked ? '展开明信片' : '收起明信片'}
              onClick={() => setExpanded(docked)}>
              {docked ? <Maximize2 /> : <Minimize2 />}
            </button>
          )}
        </figcaption>
      </figure>
      <div className="postcard-weeks" data-no-turn role="group" aria-label="明信片安排">
        {continuous ? <button onClick={() => browse('modes')}>
          <span>{weeks[0].name}</span><small>换图方式</small><ChevronRight />
        </button> : weeks.map((w, i) => <button key={w.start} title={w.range + ' · ' + w.name}
          aria-label={'预览' + w.label + '明信片 · ' + w.name} onClick={() => browse(w.start)}>
          {i === 1 && <ArrowRight aria-hidden />}<small>{w.label}</small><span>{w.name}</span>
        </button>)}
      </div>
    </div>
  )
}
