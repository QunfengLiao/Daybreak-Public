import { useId, useState, type CSSProperties } from 'react'
import { ChevronRight } from 'lucide-react'
import { CategoryDot } from './CategoryPicker'
import { categoryInk, minute, type Period, type summarize } from './statistics'
import { duration } from './timer'

type Summary = ReturnType<typeof summarize>
interface ChartProps {
  summary: Summary
  selected: string
  custom?: string[]
}
const minutesText = (ms: number) => ms && ms < minute ? '<1' : String(Math.floor(ms / minute))
const precise = (ms: number) => duration(ms).trim()

function RingText({ ms, count, label, period }: {
  ms: number; count: number; label: string; period: Period
}) {
  const minutes = Math.floor(ms / minute)
  const hours = Math.floor(minutes / 60)
  return (
    <div className="ring-reading">
      <span title={label}>{label}</span>
      {period !== 'day' && hours > 0 ? (
        <strong className="ring-hours">{hours}<small>小时</small>{minutes % 60 > 0 && <>{minutes % 60}<small>分</small></>}</strong>
      ) : <strong>{minutes || Math.max(1, Math.floor(ms / 1000))}</strong>}
      <span>{period !== 'day' && hours ? '' : minutes ? '分钟 · ' : '秒 · '}{count} 次</span>
    </div>
  )
}

export function Distribution({ summary, period, label, custom, selected, onSelect }: ChartProps & {
  label: string; period: Period; onSelect: (name: string) => void
}) {
  const [hover, setHover] = useState('')
  const { parts, counts } = summary
  const hot = parts.find(p => p.name === (hover || selected))
  const summaryLabel = label + ' ' + precise(summary.ms) + '，共 ' + summary.count + ' 次'
  let offset = 0
  return (
    <section className="distribution" aria-label="分类占比">
      <div className="focus-ring" role="img" aria-label={summaryLabel}>
        <svg viewBox="0 0 224 224" aria-hidden onPointerLeave={() => setHover('')}>
          <g transform="rotate(-90 112 112)">
            {parts.map((p) => {
              const start = offset
              offset += p.share
              const gap = parts.length === 1 ? 0 : Math.min(.66, p.share / 6)
              return (
                <circle key={p.name} cx={112} cy={112} r={92} pathLength={100} fill="none"
                  stroke={categoryInk(p.name, custom)} strokeWidth={p === hot ? 26 : 20}
                  strokeDasharray={(p.share - gap) + ' 100'} strokeDashoffset={-(start + gap / 2)}
                  opacity={hot && hot !== p ? .35 : 1}
                  onPointerMove={e => { if (e.pointerType === 'mouse') setHover(p.name) }}
                  onClick={() => onSelect(p.name)}
                />
              )
            })}
          </g>
        </svg>
        <RingText label={hot?.name ?? label} ms={hot?.ms ?? summary.ms} period={period}
          count={hot ? counts.get(hot.name) ?? 0 : summary.count} />
      </div>
      <div className="subject-key" onPointerLeave={() => setHover('')}>
        <div className="subject-line key-head" aria-hidden>
          <span>分类</span><span>专注时长</span><span>占比</span>
        </div>
        {parts.map(p => {
          const percent = p.percent === 0 ? '<1%' : p.percent === 100 && parts.length > 1 ? '>99%' : p.percent + '%'
          return (
            <button key={p.name} type="button" className="subject-line"
              aria-pressed={p.name === selected} data-active={p === hot}
              onPointerMove={e => { if (e.pointerType === 'mouse') setHover(p.name) }}
              onClick={() => onSelect(p.name)}
            >
              <span><CategoryDot name={p.name} custom={custom} /><b title={p.name}>{p.name}</b></span>
              <span>{p.ms < minute || period === 'month' ? precise(p.ms) : minutesText(p.ms) + ' 分钟'}</span>
              <strong>{percent}</strong><ChevronRight aria-hidden />
            </button>
          )
        })}
      </div>
    </section>
  )
}

export interface PlotDay {
  day: string
  ms: number
  available: boolean
  totals?: Map<string, number>
}
interface Plot {
  days: PlotDay[]
  openDay: (day: string) => void
  today: string
}

export function WeekPlot({ days, today, summary, custom, selected, openDay }: Plot & ChartProps) {
  const peak = Math.max(1, ...days.map(d => d.ms))
  const categories = selected ? [selected] : summary.parts.map(p => p.name)
  return (
    <div className="week-plot" role="group" aria-label="每周每日专注时长">
      {days.map(({ day, ms, totals, available }, i) => (
        <button type="button" key={day} disabled={!available} aria-current={day === today ? 'date' : undefined}
          aria-label={day + '，' + (available ? precise(ms) : '暂无日期')} onClick={() => openDay(day)}>
          <span>{available ? minutesText(ms) : '—'}</span>
          <span className="column"><span style={{ height: (ms * 100 / peak) + '%' }}>
            {categories.map(name => {
              const value = totals?.get(name)
              return value && <i key={name} style={{ height: (value * 100 / ms) + '%', backgroundColor: categoryInk(name, custom) }} />
            })}
          </span></span>
          <span>{day === today ? '今天' : '周' + '一二三四五六日'[i]}</span>
        </button>
      ))}
    </div>
  )
}

export function MonthPlot({ days, openDay, selected, custom }: Plot & Pick<ChartProps, 'custom' | 'selected'>) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const peak = Math.max(1, ...days.map(d => d.ms))
  const active = days.flatMap((d, i) => d.available ? [i] : [])
  const first = active[0]
  const last = active[active.length - 1]
  const best = days.findIndex(d => d.ms === peak)
  const [cursor, setCursor] = useState(best < 0 ? last : best)
  const current = days[cursor]
  if (!current) return null
  const x = (i: number) => 100 * i / (days.length - 1)
  const y = (i: number) => 96 - (days[i].ms / peak) * 88
  const line = active.map((i, pos) => (pos ? 'L' : 'M') + x(i) + ' ' + y(i)).join(' ')
  const ink = selected ? categoryInk(selected, custom) : 'var(--accent)'
  return (
    <div className="month-plot" style={{ '--series': ink } as CSSProperties}>
      <div className="month-summary">
        <span>累计专注 <b>{days.filter(d => d.ms).length}</b> 天</span>
        <button type="button" onClick={() => openDay(current.day)}>
          <span>{cursor + 1} 日</span> {precise(current.ms)} <ChevronRight />
        </button>
      </div>
      <div className="line-plot" onPointerMove={e => {
        if (e.pointerType === 'mouse' || !e.buttons) return
        const bounds = e.currentTarget.getBoundingClientRect()
        const i = Math.round((e.clientX - bounds.left) * (days.length - 1) / bounds.width)
        if (i >= first && i <= last) setCursor(i)
      }}>
        <span className="axis-label" style={{ top:'8%' }}>{minutesText(peak)}</span>
        <span className="axis-label" style={{ top:'52%' }}>{minutesText(peak / 2)}</span>
        <span className="axis-label" style={{ top:'96%' }}>0</span>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".17" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <path d={line + ' L' + x(last) + ' 96 L' + x(first) + ' 96Z'} fill={'url(#' + id + ')'} />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        {days.map(({ day, available }, i) => (
          <button type="button" key={day} disabled={!available}
            aria-label={day + '，' + (available ? precise(days[i].ms) : '暂无日期')}
            aria-pressed={i === cursor} tabIndex={i === cursor ? 0 : -1}
            style={{ left: x(i) + '%', width: (100 / (days.length - 1)) + '%' }}
            onPointerEnter={e => { if (available && e.pointerType === 'mouse') setCursor(i) }}
            onClick={e => {
              if (i === cursor || e.detail === 0) openDay(day)
              else setCursor(i)
            }}
            onKeyDown={e => {
              const next = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1
                : e.key === 'Home' ? first : e.key === 'End' ? last : undefined
              if (next === undefined) return
              e.preventDefault()
              e.stopPropagation()
              if (next < first || next > last) return
              setCursor(next)
              e.currentTarget.parentElement?.querySelectorAll('button')[next].focus()
            }}>
            {available && <i style={{ top: y(i) + '%' }} />}
            {([0, 6, 13, 20, days.length - 1].includes(i)) && <span>{i + 1}日</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
