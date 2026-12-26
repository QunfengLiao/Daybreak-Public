import { useLayoutEffect, useRef, type PointerEvent, type KeyboardEvent } from 'react'
import { RotateCcw } from 'lucide-react'
import { Slider } from 'radix-ui'
import { Button } from '../../../controls/src/components/ui/fields'
import { center, overhang, pan, photoStyle, presentation, type Photo } from './appearance'
import './react-crop.css'

function Range({
  title,
  value,
  min,
  max,
  onChange,
}: {
  title: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  return (
    <div className="photo-range">
      <span>{title}</span>
      <output>{value}%</output>
      <Slider.Root value={[value]} min={min} max={max} step={1} onValueChange={(v) => onChange(v[0])}>
        <Slider.Track className="crop-track">
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb className="crop-thumb" aria-label={title} aria-valuetext={value + '%'} />
      </Slider.Root>
    </div>
  )
}

type Drag = { id: number; left: number; top: number; dx: number; dy: number; x: number; y: number }

export default function PhotoCrop({
  photo,
  onChange,
  compact,
}: {
  photo: Photo
  onChange: (next: Photo) => void
  compact?: boolean
}) {
  const image = useRef<HTMLImageElement>(null)
  const drag = useRef<Drag | null>(null)
  const mode = compact ? undefined : presentation(photo).mode
  useLayoutEffect(() => {
    if (mode !== 'background') return
    const frame = image.current!.parentElement!
    const paper = document.querySelector('main.paper')
    const resize = () => {
      const imagePage = paper?.querySelector<HTMLElement>('.page-contents:not([hidden]) .paper-imprint')
      const book = paper?.getBoundingClientRect()
      const stacked = window.innerWidth <= 820
      const w = imagePage?.clientWidth || (book?.width ?? window.innerWidth) / (stacked ? 1 : 2)
      const h = imagePage?.clientHeight || (stacked
        ? Math.max(240, Math.min(window.innerHeight * .52, window.innerWidth * 1.11, 550))
        : book?.height ?? window.innerHeight)
      frame.style.setProperty('--desk-ratio', String(photo.presentation ? w / h : window.innerWidth / window.innerHeight))
    }
    resize()
    const observer = new ResizeObserver(resize)
    if (paper) observer.observe(paper)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [mode, photo.presentation])
  function change(patch: Partial<Photo>) {
    onChange({ ...photo, ...patch })
  }

  function begin(ev: PointerEvent<HTMLDivElement>) {
    const img = image.current
    if (drag.current || !ev.isPrimary || ev.button !== 0 || !img?.naturalWidth) return
    const space = overhang(img.clientWidth, img.clientHeight, img.naturalWidth, img.naturalHeight, photo.zoom)
    ev.currentTarget.setPointerCapture(ev.pointerId)
    drag.current = {
      id: ev.pointerId,
      left: ev.clientX,
      top: ev.clientY,
      dx: space.x,
      dy: space.y,
      x: photo.x,
      y: photo.y,
    }
  }
  function move(ev: PointerEvent<HTMLDivElement>) {
    const pos = drag.current
    if (!pos || ev.pointerId !== pos.id || !image.current) return
    pos.x = pan(photo.x, ev.clientX - pos.left, pos.dx)
    pos.y = pan(photo.y, ev.clientY - pos.top, pos.dy)
    Object.assign(image.current.style, photoStyle({ ...photo, x: pos.x, y: pos.y }))
  }
  function end(ev: PointerEvent<HTMLDivElement>) {
    const pos = drag.current
    if (!pos || ev.pointerId !== pos.id) return
    drag.current = null
    change({ x: pos.x, y: pos.y })
  }
  function nudge(ev: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(ev.key) || drag.current) return
    ev.preventDefault()
    ev.stopPropagation()
    const step = ev.shiftKey ? 10 : 3
    const dx = ev.key === 'ArrowLeft' ? step : ev.key === 'ArrowRight' ? -step : 0
    const dy = ev.key === 'ArrowUp' ? step : ev.key === 'ArrowDown' ? -step : 0
    change({ x: pan(photo.x, -dx, 100), y: pan(photo.y, -dy, 100) })
  }
  return (
    <div className={'crop-grid' + (compact ? ' compact' : '')} data-mode={mode}>
      <div
        className="crop-frame"
        tabIndex={0}
        role="group"
        aria-label="照片取景，拖动照片或按方向键调整"
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onKeyDown={nudge}
      >
        <img ref={image} src={photo.src} style={{ ...photoStyle(photo),
          opacity: mode === 'background' ? photo.opacity / 100 : undefined }} alt="" draggable={false} />
      </div>
      <div className="crop-options">
        <p>拖动照片或用方向键调整位置。</p>
        <Range
          title="缩放"
          value={Math.round(photo.zoom * 100)}
          min={100}
          max={300}
          onChange={(v) => change({ zoom: v / 100 })}
        />
        {mode === 'background' && (
          <>
            <Range
              title="背景浓度"
              value={photo.opacity}
              min={0}
              max={100}
              onChange={(opacity) => change({ opacity })}
            />
            {photo.opacity === 0 && <p>背景已隐藏</p>}
          </>
        )}
        <Button variant="ghost" onClick={() => change(center)}>
          <RotateCcw />
          重新居中
        </Button>
      </div>
    </div>
  )
}
