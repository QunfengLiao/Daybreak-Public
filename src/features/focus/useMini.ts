import { useEffect, useEffectEvent, useState } from 'react'
import { toast } from 'sonner'
import { canFloat, listenMini, syncWindow, type MiniAction } from '../../platform/mini'
import type { useFocus } from './useFocus'

export function useMini(clock: ReturnType<typeof useFocus>, dark: boolean, back: () => void) {
  const [attached, setAttached] = useState(false)
  const { active, data, busy, error } = clock
  function sync(show = false) {
    const view = active && {
      label: active.label, resumedAt: active.resumedAt, remainingMs: active.remainingMs,
      minutes: data.minutes, busy, dark, error: !!error,
    }
    return syncWindow(view, show)
  }
  const refresh = useEffectEvent(async () => {
    await sync().catch(() => setAttached(false))
    if (!active) setAttached(false)
  })
  const receive = useEffectEvent((action: MiniAction) => {
    if (action === 'ready') {
      setAttached(true)
      void refresh()
    } else if (action === 'return' || action === 'close') {
      setAttached(false)
      if (action === 'return') back()
    } else if (active && !busy && !error && (
      (action === 'pause' && active.resumedAt !== null) || (action === 'resume' && active.resumedAt === null)
    )) {
      void clock.toggle()
    } else {
      void refresh()
    }
  })
  useEffect(() => {
    if (!canFloat) return
    const stop = listenMini<MiniAction>(receive)
    return () => { void stop.then((unlisten) => unlisten()) }
  }, [])
  useEffect(() => {
    if (attached) void refresh()
  }, [active, busy, error, attached, dark])
  if (!canFloat) return
  return async () => {
    if (!active || busy) return
    try {
      await sync(true)
    } catch {
      toast.error('未能打开专注小窗，主窗口的计时仍在继续。')
    }
  }
}
