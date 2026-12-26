import type { PageRepository } from '../../platform/pages'
import type { PlanText } from './model'

export interface Draft extends PlanText {
  id: string
  existing: boolean
  original?: PlanText
}
type DraftPage = { kind: 'draft'; day: string; draft: Draft | null }
export type DraftStatus = 'empty' | 'saving' | 'saved' | 'failed' | 'conflict'

export function isWritten(d: Draft) {
  return d.original
    ? d.title !== d.original.title || d.note !== d.original.note || d.category !== d.original.category
    : !!(d.title || d.note || d.category)
}

// Serialize writes independently for each date. The first keystroke starts a write
// immediately. If typing outruns SQLite, persist only the most recent pending value.
export function createDraftPad(repo: PageRepository, day: string, report: (status: DraftStatus) => void) {
  let revision = 0
  let stored: string | undefined
  let pending: Draft | null | undefined
  let running: Promise<void> | undefined
  let conflict = false
  async function open() {
    const { page, revision: current } = await repo.get<DraftPage>('draft:' + day)
    revision = current
    stored = page?.draft?.id
    report(stored ? 'saved' : 'empty')
    return page?.draft ?? undefined
  }
  async function drain() {
    while (pending !== undefined) {
      const draft = pending
      pending = undefined
      try {
        revision = await repo.save<DraftPage>(revision, { kind: 'draft', day, draft })
        stored = draft?.id
        if (pending === undefined) report(draft ? 'saved' : 'empty')
      } catch (error) {
        if (error === 'stale') {
          conflict = true
          pending = undefined
          report('conflict')
        } else if (pending === undefined) report('failed')
      }
    }
    running = undefined
  }
  function write(value?: Draft) {
    if (conflict) return
    const draft = value && isWritten(value) ? value : null
    if (!draft && !running && !stored) {
      report('empty')
      return
    }
    pending = draft
    report('saving')
    running ??= drain()
  }
  async function prepare(draft: Draft) {
    while (running) await running
    // A recovered edit may have been turned into a new item after its source changed.
    if (stored && stored !== draft.id && !conflict) {
      write(draft)
      while (running) await running
      if (stored && stored !== draft.id && !conflict) throw 'unavailable'
    }
    // Once a competing draft wins, explicit Save can still save the plan, leaving
    // the other window's draft untouched. Day revisions guard the actual plan.
    return stored === draft.id && !conflict ? revision : undefined
  }
  function consumed(version?: number) {
    if (version !== undefined) {
      revision = version + 1
      stored = undefined
    }
    if (!conflict) report('empty')
  }

  async function flush() {
    while (running) await running
  }
  function revised(next: number) {
    if (revision + 1 === next && !conflict) revision = next
    else {
      conflict = true
      report('conflict')
    }
  }
  return { open, write, prepare, consumed, flush, revised }
}
