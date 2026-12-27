import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import bell from '../../assets/chime.wav'
import { usePage } from '../usePage'
import { useAmbience } from './useAmbience'
import { finish, remaining, validMinutes, type Focus, type PlanSource, type Session, type WeeklyGoal } from './timer'
import { addCategory as appendCategory, categoryNames, editCategory, editGoal, recategorize, validCategory, type CategoryEdit } from './statistics'
import { saveCategory } from '../../platform/pages'
import type { Planner } from '../plans/usePlanner'

function notificationPermission() {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

// Follow committed changes in unsaved selections such as a free timer or a
// statistics filter. A newly mounted editor already has the latest catalogue.
export function useCategoryChange(edit: CategoryEdit | undefined, apply: (edit: CategoryEdit) => void) {
  const seen = useRef(edit)
  useLayoutEffect(() => {
    if (!edit || seen.current === edit) return
    seen.current = edit
    apply(edit)
  }, [edit, apply])
}

export function useFocus(editPlans: Planner['editCategories']) {
  const page = usePage<Focus>({ kind: 'focus', active: null, minutes: 60, sound: false, records: [] })
  const { data, save, busy, ready, error } = page
  const { active } = data
  const [categoryEdit, setCategoryEdit] = useState<CategoryEdit>()
  // A single preselection survives both tabs. Invalid custom input stays in the editor.
  const [selected, setSelected] = useState<number>()
  const minutes = selected ?? data.minutes
  const [now, setNow] = useState(Date.now)
  const [notice, setNotice] = useState('')
  const notified = useRef(false)
  const [finished, setFinished] = useState<{ label: string; source?: PlanSource; category?: string }>()
  const left = active ? remaining(active, now) : data.minutes * 60_000
  const ambience = useAmbience(ready && !!active && active.resumedAt !== null && left > 0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [soundError, setSoundError] = useState(false)
  const [permission, setPermission] = useState(notificationPermission)
  const [notify, setNotify] = useState(() => localStorage.getItem('daybreak.desktop') === 'yes')
  const desktop = notify && permission === 'granted'

  useEffect(() => {
    const player = new Audio(bell)
    audio.current = player
    player.onended = player.onpause = () => setPlaying(false)
    return () => {
      player.onended = player.onpause = null
      player.pause()
      audio.current = null
    }
  }, [])

  async function toggleDesktop() {
    if (permission === 'unsupported') return
    try {
      const result =
        Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
      setPermission(result)
      const enabled = !desktop && result === 'granted'
      setNotify(enabled)
      localStorage.setItem('daybreak.desktop', enabled ? 'yes' : 'no')
    } catch {
      setPermission('unsupported')
    }
  }

  async function chime(preview = true) {
    const player = audio.current
    if (!player) return
    if (preview && !player.paused) {
      player.pause()
      return
    }
    setSoundError(false)
    try {
      player.currentTime = 0
      await player.play()
      setPlaying(!player.paused)
    } catch {
      setSoundError(true)
      if (!preview) setNotice((message) => message + '（未能播放铃声）')
    }
  }

  // An alarm is tied to the deadline, not the completion of a database write.
  // A wake event, the next tick and a save retry can all see the same expiry.
  function notifyExpiry() {
    if (!active || notified.current) return
    notified.current = true
    setFinished({ label: active.label, source: active.source, category: active.category })
    setNotice('专注时间到 · ' + active.label)
    if (data.sound) void chime(false)
    if (desktop) {
      const failed = () => setNotice((message) => (message ? message + '（系统通知不可用）' : ''))
      try {
        // Keep private task titles off the lock screen. Audio is handled by the app.
        const alert = new Notification('Daybreak', {
          body: '专注时间到，休息一下吧。',
          silent: true,
          tag: 'daybreak-focus',
        })
        alert.onerror = failed
        alert.onclick = () => {
          window.focus()
          alert.close()
        }
      } catch {
        failed()
      }
    }
  }

  async function end(automatic = false) {
    if (!active) return
    const current = Date.now()
    const expired = remaining(active, current) === 0
    if (automatic && !expired) return
    if (expired) notifyExpiry()
    if (!busy && ready) await save(finish(data, current))
  }

  // Check wall time on wake, with one application render per displayed second.
  const tick = useEffectEvent(() => {
    if (!active || active.resumedAt === null) return
    const current = Date.now()
    const ms = remaining(active, current)
    if (Math.ceil(ms / 1000) !== Math.ceil(left / 1000)) setNow(current)
    if (!ms && (!error || !notified.current)) void end(true)
  })
  useEffect(() => {
    if (!active || active.resumedAt === null) return
    tick()
    const handle = setInterval(tick, 250)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(handle)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [active])

  async function start(label: string, minutes: number, source?: PlanSource, category?: string) {
    if (!ready || busy || active || !validMinutes(minutes)) return
    ambience.prepare()
    const current = Date.now()
    setNow(current)
    const saved = await save({
      ...data,
      minutes,
      active: {
        source,
        category,
        label: label.trim() || '自由专注',
        remainingMs: minutes * 60_000,
        resumedAt: current,
      },
    })
    if (saved) {
      notified.current = false
      setSelected(minutes)
      setFinished(undefined)
      setNotice('')
    }
    return saved
  }

  async function addCategory(name: string) {
    if (!validCategory(name)) return false
    const current = page.read().data
    return categoryNames(current).includes(name) || save(appendCategory(current, name))
  }

  async function manageCategory(change: CategoryEdit, ink?: number) {
    const next = editCategory(page.read().data, change, ink)
    if (!next) return false
    if (change.from === change.to) return save(next)
    if (!await save(next, revision =>
      editPlans(change, () => saveCategory(revision, next, change)))) return false
    setFinished(value => value && recategorize(value, change))
    setCategoryEdit(change)
    return true
  }

  // Delayed actions (including Undo) must never write an old snapshot over
  // sessions that finished meanwhile. Equal labels/timestamps are not identities.
  async function reclassify(item: Session, category?: string) {
    const current = page.read().data
    const records = [...current.records]
    const index = records.indexOf(item)
    if (index < 0) return
    const updated = { ...item, category }
    records[index] = updated
    if (await save({ ...current, records })) return updated
  }

  function setGoal(goal: WeeklyGoal) {
    const current = page.read().data
    return save({ ...current, goals: editGoal(current.goals ?? [], goal) })
  }

  function toggle() {
    if (!active || busy || !ready) return
    const current = Date.now()
    const ms = remaining(active, current)
    if (!ms) return end(true)
    if (active.resumedAt === null) ambience.prepare()
    setNow(current)
    return save({
      ...data,
      active: {
        ...active,
        remainingMs: ms,
        resumedAt: active.resumedAt === null ? current : null,
      },
    })
  }

  return {
    ...page,
    addCategory,
    manageCategory,
    categoryEdit,
    reclassify,
    setGoal,
    ambience,
    minutes,
    selectMinutes(value: number) {
      if (validMinutes(value) && !active) setSelected(value)
    },
    left,
    active,
    notice,
    finished: active ? undefined : finished,
    clearNotice: () => {
      setNotice('')
      setFinished(undefined)
    },
    toggle,
    end,
    start,
    toggleSound: () => save({ ...data, sound: !data.sound }),
    chime,
    playing,
    soundError,
    permission,
    desktop,
    toggleDesktop,
  }
}
