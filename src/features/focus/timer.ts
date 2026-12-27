export interface PlanSource { day: string; id: string }
export interface Timer {
  label: string
  category?: string
  remainingMs: number
  resumedAt: number | null
  source?: PlanSource
}
export function validMinutes(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= 180
}
export interface Session { planId?: string; label: string; endedAt: number; elapsedMs: number; category?: string }
export interface WeeklyGoal { week: string; category?: string; minutes: number }
export interface Focus {
  kind: 'focus'
  minutes: number
  sound: boolean
  active: Timer | null
  records: Session[]
  categories?: string[]
  palette?: number[]
  goals?: WeeklyGoal[]
}

export function remaining(timer: Timer, now: number) {
  if (timer.resumedAt === null) return timer.remainingMs
  return Math.max(0, timer.remainingMs - Math.max(0, now - timer.resumedAt))
}

export function finish(focus: Focus, now: number): Focus {
  const timer = focus.active
  if (!timer) return focus
  const elapsedMs = focus.minutes * 60_000 - remaining(timer, now)
  // When resuming after sleep, include only the requested time and use the original deadline.
  const endedAt = timer.resumedAt === null ? now : Math.min(now, timer.resumedAt + timer.remainingMs)
  const record = {
    label: timer.label, endedAt, elapsedMs,
    ...(timer.category && { category: timer.category }),
    ...(timer.source && { planId: timer.source.id }),
  }
  return { ...focus, active: null, records: elapsedMs > 0 ? [record, ...focus.records] : focus.records }
}

export function displayTime(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
}

export function duration(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes === 0) return ms ? Math.max(1, Math.floor(ms / 1000)) + ' 秒' : '0 分钟'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return (hours ? hours + ' 小时' : '') + (rest ? ' ' + rest + ' 分钟' : '')
}
