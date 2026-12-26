import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactElement } from 'react'
import { Dialog } from 'radix-ui'
import { Check, ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { Print } from './gallery'
import { pixelSize, savePicture } from './save'
import { pictureWheel } from './wheel'
import './picture-viewer.css'

type View = { slides: Print[]; index: number; day: string }

export default function PictureViewer({ children, ...view }: View & { children: ReactElement }) {
  return <Dialog.Root>
    <Dialog.Trigger asChild>{children}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="viewer-shade" />
      <Preview {...view} />
    </Dialog.Portal>
  </Dialog.Root>
}

type Drag = { pointer: number; x: number; y: number; left: number; top: number }
type Size = { width: number; height: number }

function Preview({ slides, index, day }: View) {
  // Freeze the open roll. A pending download must not switch the picture under
  // the user's pointer or change what the save dialog will receive.
  const [photos] = useState(slides)
  const [at, setAt] = useState(index)
  const [size, setSize] = useState<Size>()
  const [zoom, setZoom] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const image = useRef<HTMLImageElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const drag = useRef<Drag | null>(null)
  const moved = useRef(false)
  const print = photos[at]
  const count = photos.length

  const next = useCallback((step: number) => {
    if (saving || count < 2) return
    setZoom(false)
    setSize(undefined)
    setSaved(false)
    setError('')
    setAt(n => (n + count + step) % count)
  }, [saving, count])

  useEffect(() => {
    const el = viewport.current
    if (!el || zoom || count < 2) return
    const wheel = pictureWheel(next)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [next, zoom, count])

  useEffect(() => {
    if (!saved) return
    const timeout = window.setTimeout(() => setSaved(false), 2400)
    return () => window.clearTimeout(timeout)
  }, [saved])

  // Only the image is transformed, leaving the arrows and toolbar stationary.
  // Bounds apply to the fitted image, not to the letterboxing around it.
  function pan(x: number, y: number) {
    const el = image.current
    const view = viewport.current
    if (!el || !view) return
    const clamp = (value: number, max: number) => max > 0 ? Math.max(-max, Math.min(max, value)) : 0
    el.style.setProperty('--pan-x', clamp(x, el.clientWidth - view.clientWidth / 2) + 'px')
    el.style.setProperty('--pan-y', clamp(y, el.clientHeight - view.clientHeight / 2) + 'px')
  }

  function magnify(point?: { clientX: number; clientY: number }) {
    if (!size || saving) return
    const box = viewport.current!.getBoundingClientRect()
    if (point && !zoom) pan(box.left + box.width / 2 - point.clientX, box.top + box.height / 2 - point.clientY)
    else pan(0, 0)
    setZoom(!zoom)
  }

  useEffect(() => {
    const reset = () => setZoom(false)
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])

  function start(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button || saving) return
    const { style } = image.current!
    e.currentTarget.setPointerCapture(e.pointerId)
    moved.current = false
    drag.current = {
      pointer: e.pointerId, x: e.clientX, y: e.clientY,
      left: parseFloat(style.getPropertyValue('--pan-x')) || 0,
      top: parseFloat(style.getPropertyValue('--pan-y')) || 0,
    }
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const origin = drag.current
    if (!origin || origin.pointer !== e.pointerId) return
    const dx = e.clientX - origin.x, dy = e.clientY - origin.y
    if (!moved.current && Math.hypot(dx, dy) < 6) return
    moved.current = true
    if (zoom) {
      e.currentTarget.dataset.panning = ''
      pan(origin.left + dx, origin.top + dy)
    }
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    const origin = drag.current
    if (!origin || origin.pointer !== e.pointerId) return
    drag.current = null
    delete e.currentTarget.dataset.panning
    const dx = e.clientX - origin.x, dy = e.clientY - origin.y
    if (e.type !== 'pointerup' || Math.hypot(dx, dy) >= 6) moved.current = true
    if (!zoom && e.type === 'pointerup' && Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) * 1.35)
      next(dx < 0 ? 1 : -1)
  }

  async function save() {
    if (!size || !image.current || saving) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      setSaved(await savePicture(image.current, day, at + 1))
    } catch (e) {
      setError(e instanceof Error && !(e instanceof DOMException) ? e.message : '图片保存失败，请重试。')
    } finally { setSaving(false) }
  }

  return <Dialog.Content className="picture-viewer" data-no-turn
    onEscapeKeyDown={e => { if (saving) e.preventDefault() }}
    onInteractOutside={e => { if (saving) e.preventDefault() }}
    onOpenAutoFocus={e => { e.preventDefault(); close.current?.focus({ preventScroll: true }) }}
    onKeyDown={e => {
      if (e.metaKey || e.altKey || e.ctrlKey) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        e.stopPropagation()
        next(e.key === 'ArrowLeft' ? -1 : 1)
      }
    }}>
    <Dialog.Title className="sr-only">图片预览</Dialog.Title>
    <Dialog.Description className="sr-only">点击图片可放大查看。左右翻看不会更改当天的明信片，按 Esc 关闭。</Dialog.Description>
    <div className="viewer-bar">
      <div className="viewer-order" aria-label={'第 ' + (at + 1) + ' 张，共 ' + count + ' 张'}>
        <b>{String(at + 1).padStart(2, '0')}</b><i />{String(count).padStart(2, '0')}
      </div>
      <button type="button" onClick={() => magnify()} disabled={!size || saving}
        aria-label={zoom ? '适应窗口' : '放大两倍'} title={zoom ? '适应窗口' : '放大两倍'}>
        {zoom ? <ZoomOut /> : <ZoomIn />}
      </button>
      <Dialog.Close ref={close} aria-label="关闭图片预览" title="关闭 (Esc)" disabled={saving}><X /></Dialog.Close>
    </div>
    <div className="viewer-stage">
      {count > 1 && <button type="button" className="viewer-before" aria-label="预览上一张" disabled={saving}
        onClick={() => next(-1)}><ChevronLeft /></button>}
      <div className="viewer-viewport" ref={viewport} onClick={e => {
        if (e.target === e.currentTarget && !saving) close.current?.click()
      }}>
        <button type="button" className="viewer-lens" aria-label={zoom ? '还原图片' : '查看图片细节'}
          style={{ width: size ? 'min(100cqw, ' + (100 * size.width / size.height) + 'cqh)' : undefined }}
          data-zoomed={zoom || undefined} onPointerDown={start} onPointerMove={move}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onClick={e => { if (!e.detail || !moved.current) magnify(e.detail ? e : undefined) }}>
          <img ref={image} key={print.id} src={print.src} alt={print.title} draggable={false}
            onLoad={e => setSize(pixelSize(e.currentTarget))}
            onError={() => setError('这张图片暂时无法打开。')} />
        </button>
      </div>
      {count > 1 && <button type="button" className="viewer-after" aria-label="预览下一张" disabled={saving}
        onClick={() => next(1)}><ChevronRight /></button>}
    </div>
    <div className="viewer-foot">
      <div className="viewer-caption" aria-live="polite" aria-atomic="true">
        <strong>{print.title}</strong>
        <span>{print.author ? '摄影 · ' + print.author + ' · CC0' : print.chapter}
          {size && <small>{size.width} × {size.height}</small>}
        </span>
      </div>
      <button type="button" className="viewer-save" disabled={!size || saving}
        onClick={save} aria-live="polite">
        {saved ? <Check /> : <Download />}{saving ? '保存中…' : saved ? '已保存' : '保存图片'}
      </button>
    </div>
    {error && <div className="viewer-error" role="alert">{error}</div>}
  </Dialog.Content>
}
