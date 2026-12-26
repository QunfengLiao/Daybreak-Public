import { useState } from 'react'
import type { Photo } from '../skins/appearance'
import { usePage } from '../usePage'
import { repeats, ruleFor, type Life, type Occasion } from './dates'

type Draft = Occasion & { crop?: Photo }

export function useLife() {
  const page = usePage<Life>({ kind: 'life', events: [] })
  const { events } = page.data
  // The draft lives with the notebook so switching sections never loses an edit.
  const [editing, setEditing] = useState<Draft>()
  const [stale, setStale] = useState(false)

  function edit(item: Occasion) {
    const existing = events.some((e) => e.id === item.id)
    const repeat = existing && repeats(item.mode) ? { ...ruleFor(item) } : undefined
    setEditing({ ...item, repeat, remind: item.remind ?? (existing ? 0 : 3) })
    setStale(false)
  }

  function patch(id: string, changes: Partial<Draft>) {
    setEditing((value) => (value?.id === id ? { ...value, ...changes } : value))
  }

  async function refresh() {
    if (await page.load()) setStale(!!editing)
  }

  function cancel() {
    setEditing(undefined)
    setStale(false)
  }

  async function submit(item: Occasion, remove = false) {
    const rest = events.filter((e) => e.id !== item.id)
    if (await page.save({ kind: 'life', events: remove ? rest : [item, ...rest] })) cancel()
  }

  return { ...page, events, editing, edit, patch, cancel, submit, refresh, stale }
}

export type LifeBook = ReturnType<typeof useLife>
