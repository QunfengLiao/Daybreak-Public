import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { schedule } from '../../platform/schedule'
import type { useFocus } from '../focus/useFocus'
import type { Occasion } from '../life/dates'
import type { Planner } from '../plans/usePlanner'
import { createSchedule } from './store'
import { atLabel, clamp, inbox, move, yearOf, type Change, type Edit, type Entry, type Goal, type Layout, type Period, type Sheet } from './model'

const layoutKey = 'daybreak.schedule.weekLayout'
function preferredLayout(): Layout {
  const saved = localStorage.getItem(layoutKey)
  return saved === 'grid' || saved === 'detail' ? saved : 'spread'
}

export function useSchedule(planner: Planner, clock: ReturnType<typeof useFocus>, today: string, first: string,
  events: Occasion[], captured: string, turn: (dir: number) => void, showEvent: (event: Occasion) => void) {
  const [store] = useState(() => createSchedule(schedule))
  const state = useSyncExternalStore(store.subscribe, store.read)
  const [lastUndo, setLastUndo] = useState<{ message: string; revision: number }>()
  const [placed, setPlaced] = useState<{ id: string; revision: number }>()
  const [period, setPeriod] = useState<Period>('day')
  const [layout, updateLayout] = useState<Layout>(preferredLayout)
  const serial = useRef(0)
  const [stack, setStack] = useState<{ key: number; sheet: Sheet }[]>([])
  const frame = stack.at(-1)
  const sheet = frame?.sheet
  const day = planner.selected
  const year = yearOf(day)
  const pictures = period === 'year'
  const currentYear = state.data?.year === year ? state.data : undefined
  // The light query includes the schedule but omits personal photos and the opening.
  // Keep that snapshot read-only until the complete annual record is available.
  const data = pictures && !currentYear?.pictures ? undefined : currentYear
  const yearPreview = pictures && !data && !state.stale ? currentYear : undefined
  // The inbox is shared by all years, including while the annual photos load.
  const inboxCount = useMemo(() => state.data?.entries.filter(e => e.at === inbox && !e.completed).length ?? 0,
    [state.data?.entries])
  const locked = planner.busy || state.busy
  const ready = !!data && !state.stale
  const sessions = clock.data.records
  const trigger = useRef<HTMLElement | null>(null)
  const latest = useRef({ planner, year, pictures, sheet })
  latest.current = { planner, year, pictures, sheet }

  function refresh() {
    const current = latest.current
    return store.load(current.year, current.pictures)
  }

  // Daily edits and capture keep using their own revision protocol. Do not
  // silently advance the baseline under a modal editor in another window.
  const pending = useRef(false)
  function invalidate() {
    if (!first) return
    if (store.read().busy || (sheet && data)) pending.current = true
    else void refresh()
  }
  useEffect(() => {
    if (!planner.current && !planner.reload) return
    // A day and its schedule clock are read in one SQLite transaction. Moving
    // between days with unchanged content does not require fetching a year.
    const stamp = planner.current?.scheduleRevision
    if (data && stamp !== undefined && data.revision >= stamp && data.pictures === pictures && !state.stale) return
    invalidate()
  }, [first, year, pictures, planner.current, planner.reload])
  useEffect(() => {
    if (captured || clock.categoryEdit) invalidate()
  }, [captured, clock.categoryEdit])
  useEffect(() => {
    if (pending.current && !state.busy && !sheet) {
      pending.current = false
      void refresh()
    }
  }, [sheet, state.busy])
  useEffect(() => {
    function onFocus() {
      if (!first || store.read().busy || sheet) return
      void refresh()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [first, sheet])

  function setLayout(choice: Layout) {
    localStorage.setItem(layoutKey, choice)
    updateLayout(choice)
  }
  function dismiss(all = false) {
    if (store.read().busy) return
    setStack(list => all ? [] : list.slice(0, -1))
    if (!store.read().stale) store.update({ error: '' })
  }
  function open(panel: Sheet, replace = false) {
    if (store.read().busy) return
    if (!sheet) trigger.current = document.activeElement as HTMLElement
    if (!store.read().stale) store.update({ error: '' })
    const entry = { key: ++serial.current, sheet: panel }
    setStack(list => [...(replace ? list.slice(0, -1) : list), entry])
  }
  function go(next: Period, date = day) {
    if (planner.read().busy || store.read().busy || !first) return
    dismiss(true)
    setPeriod(next)
    const target = clamp(date, first)
    if (target !== planner.read().selected) void planner.open(target)
  }
  async function reload() {
    if (await refresh()) {
      const p = latest.current.planner
      if (!p.read().busy) await p.open(p.read().selected)
    }
  }
  async function apply(change: Change, message: string, expected?: number) {
    const p = latest.current.planner
    if (p.read().busy || store.read().busy) return false
    const saved = await store.save(change, expected)
    if (!saved) {
      const issue = store.read()
      if (!latest.current.sheet && issue.error) toast.error(issue.error, issue.stale ? {
        action: { label: '重新读取', onClick: () => void reload() },
      } : {})
      return false
    }
    if (change.kind === 'tasks') setPlaced({ id: change.edits[0].id, revision: saved.revision })
    const selected = p.read().selected
    if (change.kind === 'undo' || change.kind === 'removeGoal' || (change.kind === 'tasks'
      && change.edits.some(edit => edit.from === selected || ('at' in edit && edit.at === selected)))) {
      await p.open(selected)
    }
    if (change.kind === 'tasks' || change.kind === 'removeGoal') undoable(message, saved.revision)
    else if (message) toast.success(message)
    return true
  }
  function undoable(message: string, revision: number) {
    setLastUndo({ message, revision })
  }
  const undo = lastUndo && (state.data?.revision ?? 0) <= lastUndo.revision && !state.stale ? lastUndo : undefined
  function restore() {
    if (undo) void apply({ kind: 'undo' }, '已撤销', undo.revision)
  }
  useEffect(() => {
    if (!lastUndo) return
    const timeout = setTimeout(() => setLastUndo(undefined), 6500)
    return () => clearTimeout(timeout)
  }, [lastUndo])
  // A modal makes outside controls inert. Offer undo inside a still-open
  // panel, and only show the page toast when its action can actually be used.
  useEffect(() => {
    if (!undo || sheet) return
    // Give each presentation its own lifetime. Reusing a dismissing Sonner
    // id after closing a sheet leaves the new action inert during the exit.
    const id = toast.success(undo.message, {
      className: 'schedule-toast', duration: 6500, action: { label: '撤销', onClick: restore },
    })
    return () => { toast.dismiss(id) }
  }, [undo, sheet])
  function tasks(edits: Edit[], message: string) {
    return apply({ kind: 'tasks', edits }, message)
  }
  async function place(item: Entry, at: string) {
    if (item.at === at) return false
    return tasks([move(item, at)], '已移到' + atLabel(at, today))
  }
  function check(item: Entry) {
    return tasks([{ kind: 'check', from: item.at, id: item.id, done: !item.completed }],
      item.completed ? '已恢复计划' : '已完成')
  }
  function inspect(goal: Goal) {
    const target = yearOf(goal.period)
    if (goal.period.length === 4 && (!data?.pictures || target !== year)) {
      go('year', target === year ? day : goal.period + '-01-01')
    } else if (target !== year) {
      go('month', goal.period + '-01')
    }
    open({ kind: 'goal', id: goal.id })
  }
  return {
    ...state, data, yearPreview, inboxCount, first, day, today, ready, locked, clock, sessions, events, showEvent,
    placed: placed?.revision === data?.revision ? placed?.id : undefined,
    period, setPeriod, layout, setLayout, turn, go, open, dismiss, inspect, reload, sheet,
    trigger, sheetKey: frame?.key, undo, restore, depth: stack.length, apply, tasks, place, check, undoable,
  }
}

export type Planning = ReturnType<typeof useSchedule>
export const PlanningContext = createContext<Planning | null>(null)
export function usePlanning() {
  const planner = useContext(PlanningContext)
  if (!planner) throw new Error('Missing planning context')
  return planner
}
