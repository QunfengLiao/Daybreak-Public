import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { captureKey, onCaptured, openCapture, setShortcut } from '../../platform/capture'
import { canFloat } from '../../platform/mini'
import type { Planner } from './usePlanner'

export function useCapture({ selected, busy, open }: Planner) {
  const [added, setAdded] = useState('')
  useEffect(() => {
    if (!canFloat) return
    if (localStorage.getItem(captureKey) === 'yes') {
      void setShortcut(true).catch(() => {
        localStorage.removeItem(captureKey)
        toast.error('系统快捷键不可用，可从「常用」快速记录。')
      })
    }
    function key(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
          !event.ctrlKey || !event.altKey || event.metaKey || event.shiftKey || event.code !== 'KeyN' ||
          event.getModifierState('AltGraph') || localStorage.getItem(captureKey) === 'yes') return
      event.preventDefault()
      void openCapture().catch(() => toast.error('未能打开快速记录。'))
    }
    const stop = onCaptured((day) => {
      setAdded(day)
      toast.success('已记入今日计划')
    })
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      void stop.then((unlisten) => unlisten())
    }
  }, [])
  useEffect(() => {
    if (busy || !added) return
    if (selected === added) void open(added)
    setAdded('')
  }, [added, selected, busy, open])
  return added
}
