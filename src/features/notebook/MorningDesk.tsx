import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import light from '../../assets/morning-light.webp'
import { localDate } from '../plans/calendar'
import { usePostcards } from '../postcards/Postcards'
import { dailyArt } from '../postcards/gallery'
import { dailyLine } from '../postcards/almanac'
import './morning-desk.css'

const preference = 'daybreak.desk.hideCard'
const monthNames = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二']

export function useDeskCard() {
  const [visible, setVisible] = useState(() => {
    try { return localStorage.getItem(preference) !== '1' } catch { return true }
  })
  function show(next: boolean) {
    if (next === visible) return
    setVisible(next)
    try {
      if (next) localStorage.removeItem(preference)
      else localStorage.setItem(preference, '1')
    } catch {
      toast.error('这次已更改日签显示，暂时无法记住此设置。')
    }
  }
  return { visible, show }
}

function Postmark({ year }: { year: number }) {
  return <svg className="desk-postmark" viewBox="0 0 55 55" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle cx="27.5" cy="27.5" r="25.5" />
      <circle cx="27.5" cy="27.5" r="21.3" strokeWidth=".72" />
      <path d="M12 29h30M15 32h24M21 35h13M19 29a8 8 0 0 1 16 0m-8-13v-3m-8 6-3-3m19 3 3-3m-23 9h-3m28 0h3" strokeWidth="1.45" />
    </g>
    <text x="27.5" y="43" fill="currentColor" fontFamily="Georgia,serif" fontSize="7" textAnchor="middle">{year}</text>
  </svg>
}

type Props = {
  today: string
  closed: boolean
  visible: boolean
  disabled: boolean
  onToday: () => void
}

export default function MorningDesk({ today, closed, visible, disabled, onToday }: Props) {
  const { state } = usePostcards()
  const date = localDate(today)
  const weekday = '星期' + '日一二三四五六'[date.getDay()]
  // Never reuse the active photo reel here. It can contain private uploads,
  // downloaded photographs, birthdays and pictures from another date.
  const art = dailyArt(today)
  const line = state.showDailyLine === false ? '' : dailyLine(today)
  const pause = line.indexOf('，') + 1
  const split = pause && Math.max(pause, line.length - pause) <= 10
  return (
    <div className="morning-desk" inert={!closed} aria-hidden={!closed}>
      <img className="desk-light" draggable={false} src={light} alt="" />
      <i className="desk-rest" aria-hidden />
      {visible && <button type="button" className="desk-card" disabled={disabled}
        aria-label="翻到今天" aria-description={today + ' ' + weekday + ' ' + line} onClick={onToday}>
        <span className="desk-print"><img alt="" src={art.src} draggable={false} /></span>
        <span className="desk-date">
          <b>{date.getDate()}</b>
          <span>{monthNames[date.getMonth()]}月<small>{weekday}</small></span>
          <Postmark year={date.getFullYear()} />
        </span>
        {line && <span className="desk-verse" data-long={line.length > 14 || undefined}>
          {split ? <>{line.slice(0, pause)}<br />{line.slice(pause)}</> : line}
        </span>}
        <span className="desk-today">翻到今天 <ArrowRight /></span>
      </button>}
    </div>
  )
}
