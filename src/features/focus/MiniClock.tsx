import { useEffect, useState } from 'react'
import { ArrowUpRight, Pause, Play, X } from 'lucide-react'
import { control, listenMini, type MiniAction, type MiniTimer } from '../../platform/mini'
import { displayTime, remaining } from './timer'
import './mini.css'

export default function MiniClock() {
  const [timer, setTimer] = useState<MiniTimer>()
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState(false)

  function send(action: MiniAction) {
    void control(action).catch(() => setError(true))
  }
  useEffect(() => {
    const stop = listenMini<MiniTimer>((view) => {
      document.documentElement.dataset.theme = view.dark ? 'dark' : 'light'
      setNow(Date.now())
      setTimer(view)
      setError(false)
    })
    void stop.then(() => send('ready')).catch(() => setError(true))
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') send('close')
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      void stop.then((unlisten) => unlisten())
    }
  }, [])
  useEffect(() => {
    if (!timer?.resumedAt) return
    const tick = () => setNow(Date.now())
    const interval = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timer?.resumedAt])
  const left = timer ? remaining(timer, now) : 0
  const paused = timer?.resumedAt === null
  const progress = timer ? 1 - left / (timer.minutes * 60_000) : 0
  return (
    <main className="mini-clock" aria-label="专注小窗"
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0 && !(e.target as Element).closest('button')) send('drag')
      }}>
      <header>
        <i data-paused={paused} />
        <strong title={timer?.label}>{timer?.label ?? '正在连接手帐…'}</strong>
        <button aria-label="返回手帐" title="返回手帐" onClick={() => send('return')}><ArrowUpRight /></button>
        <button aria-label="收起小窗" title="收起小窗，保留计时" onClick={() => send('close')}><X /></button>
      </header>
      <section>
        <time role="timer" aria-label="剩余时间">{timer ? displayTime(left) : '--:--'}</time>
        <span>{error || timer?.error ? '请返回手帐' : paused ? '已暂停' : left ? '专注中' : '稍候'}</span>
        <button disabled={!timer || timer.busy || !left || error || timer.error}
          aria-label={paused ? '继续' : '暂停'} onClick={() => send(paused ? 'resume' : 'pause')}>
          {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
        </button>
      </section>
      <div className="mini-progress" aria-hidden>
        <b style={{width: (progress * 100) + '%'}} />
        <svg viewBox="0 0 31 26" style={{left: (progress * 100) + '%'}}>
          <path fill="currentColor" d="M1 20.5h29l-5 4H6zM15 2h1v17h-1zM13 6 4 18h9z"/>
          <path fill="var(--clay)" d="m18 4 9 14h-9z" />
        </svg>
      </div>
    </main>
  )
}
