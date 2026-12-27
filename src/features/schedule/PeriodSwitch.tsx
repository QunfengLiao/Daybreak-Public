import { useRef, type MouseEvent } from 'react'
import { ToggleGroup } from 'radix-ui'
import { scopeLabel, type Period } from './model'
import { usePlanning } from './useSchedule'

const icons = {
  day: <>
    <circle className="sun-core" cx="12" cy="12" r="4.4" />
    <path className="sun-rays" d="M12 1.5v2.4m0 16.2v2.4M1.5 12h2.4m16.2 0h2.4M4.6 4.6l1.7 1.7m11.4 11.4 1.7 1.7M4.6 19.4l1.7-1.7m11.4-11.4 1.7-1.7" />
  </>,
  week: <>
    <rect x="4.5" y="6" width="15" height="15.7" rx="2.5" strokeWidth="1.5" />
    <g className="week-sheet">
      <rect x="3.25" y="4.2" width="17.5" height="15.6" rx="2.8" fill="var(--key)" />
      <path className="period-tint" d="M4.2 8V6a1 1 0 0 1 1-1h13.6a1 1 0 0 1 1 1v2Z" />
      <path d="M9 10h6l-4 6.5" strokeWidth="2.1" />
    </g>
    <path d="M8 2.3v4m8-4v4" />
  </>,
  month: <>
    <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
    <path className="period-tint" d="M4 9V6q0-.6 1-.6h14q1 0 1 .6v3z" />
    <path d="M3 9.3h18M8 2.4v4m8-4v4" />
    {[13.1, 17.1].map(y => <g key={y} fill="currentColor" stroke="none">
      {[7.6, 12, 16.4].map(x => <circle key={x} cx={x} cy={y} r="1.15" />)}
    </g>)}
  </>,
  year: <>
    {[[3, 3], [14, 3], [14, 14], [3, 14]].map(([x, y], i) =>
      <rect key={i} x={x} y={y} width="7" height="7" rx="1.7" fill={i % 2 ? 'none' : 'var(--tint)'} />)}
  </>,
}

const ranges = Object.keys(scopeLabel) as Period[]

// Only the artwork moves. Replaying an icon must not remount the focused button.
function playIcon(svg: SVGSVGElement, period: Period) {
  const running: Animation[] = []
  function enter(part: Element, from: string, duration: number, delay = 0, opacity = 1) {
    running.push(part.animate([{ transform: from, opacity }, { transform: 'none', opacity: 1 }], {
      duration, delay, fill: 'backwards', easing: 'cubic-bezier(.22,.85,.32,1)',
    }))
  }
  switch (period) {
    case 'day':
      enter(svg.querySelector('.sun-rays')!, 'rotate(-90deg) scale(.8)', 260)
      enter(svg.querySelector('.sun-core')!, 'scale(.72)', 190, 30)
      break
    case 'week':
      enter(svg.querySelector('.week-sheet')!, 'perspective(70px) rotateX(-82deg)', 260, 0, .35)
      break
    case 'month':
      enter(svg, 'translateY(-3px)', 190)
      svg.querySelectorAll('g').forEach((row, i) => enter(row, 'translateY(-4px)', 180, i ? 100 : 30, 0))
      break
    case 'year':
      svg.querySelectorAll('rect').forEach((tile, i) => {
        const x = tile.x.baseVal.value < 12 ? 4 : -4
        const y = tile.y.baseVal.value < 12 ? 4 : -4
        enter(tile, `translate(${x}px,${y}px) scale(.72)`, 160, [0, 55, 95, 125][i], .05)
      })
  }
  return running
}

export function PeriodSwitch() {
  const { period, locked, go } = usePlanning()
  const running = useRef<Animation[]>([])

  function feedback(event: MouseEvent<HTMLButtonElement>, value: Period) {
    running.current.forEach(animation => animation.cancel())
    if (!event.detail || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    running.current = playIcon(event.currentTarget.querySelector('svg')!, value)
  }

  return (
    <ToggleGroup.Root type="single" aria-label="日程范围" className="segments periods" data-slot="toggle-group"
      value={period} disabled={locked} onValueChange={value => { if (value) go(value as Period) }}>
      {ranges.map(value => (
        <ToggleGroup.Item key={value} value={value} aria-label={scopeLabel[value]} className="segment"
          data-slot="toggle-group-item" onClick={event => feedback(event, value)}>
          <span aria-hidden className="selection" />
          <svg aria-hidden className="period-icon" data-period={value} viewBox="0 0 24 24"
            stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {icons[value]}
          </svg>
          {scopeLabel[value]}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
