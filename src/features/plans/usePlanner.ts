import { useState, useSyncExternalStore } from 'react'
import { observable } from '../usePage'
import { recategorize, type CategoryEdit } from '../focus/statistics'
import type { CategoryUpdate } from '../../platform/pages'
import { textProblem, type Day, type Plan, type PlanRepository, type PlanText } from './model'

import { createDraftPad, type Draft, type DraftStatus } from './drafts'

const errors: Record<string, string> = {
  stale: '这一天有新改动。请重新读取，再核对草稿。',
  missing: '计划状态已变化，请重新读取。',
  newer_database: '数据由更新的 Daybreak 版本保存，请升级后再打开。',
  invalid_title: '请检查计划名称，最多 120 个字。',
  invalid_note: '请检查便签，最多 1000 个字。',
  invalid_day: '日期格式有误，请重新选择。',
  in_focus: '这条计划正在专注中。请先结束专注，再删除计划。',
}

type State = {
  selected: string
  current?: Day
  drafts: Record<string, Draft>
  statuses: Record<string, DraftStatus>
  message: string
  reload: boolean
  busy: boolean
}

function emptyDraft(): Draft {
  return { id: crypto.randomUUID(), existing: false, title: '', note: '' }
}

export function view(state: State) {
  const rows = state.current?.plans ?? []
  const draft = state.drafts[state.selected] as Draft | undefined
  const visible = rows.filter((item) => item.id !== draft?.id)
  const featured = visible.find((item) => !item.completed)
  return {
    ...state,
    rows,
    draft,
    draftStatus: state.statuses[state.selected] ?? 'empty',
    featured,
    visible,
    completed: rows.filter((item) => item.completed).length,
    hasDraft: Object.values(state.drafts).some((d) => d.existing || d.title || d.note || d.category),
  }
}

export function createPlanner(repo: PlanRepository, initialDay: string) {
  const { read, update, subscribe } = observable<State>({
    selected: initialDay,
    drafts: {},
    statuses: {},
    message: '',
    reload: false,
    busy: false,
  })

  const pads = new Map<string, ReturnType<typeof createDraftPad>>()
  async function restore(day: string) {
    if (!repo.draftPages || pads.has(day)) return
    const pad = createDraftPad(repo.draftPages, day, (status) => {
      update({ statuses: { ...read().statuses, [day]: status } })
    })
    const recovered = await pad.open()
    pads.set(day, pad)
    return recovered
  }
  function replaceDraft(draft?: Draft) {
    const { selected, drafts: old } = read()
    const drafts = { ...old }
    if (draft) drafts[selected] = draft
    else delete drafts[selected]
    update({ drafts, message: read().reload ? read().message : '' })
  }
  function edit(plan?: Plan) {
    const { current, busy, draft } = view(read())
    if (busy || !current || (draft && (draft.existing || draft.title || draft.note || draft.category))) return
    const original = plan && { title: plan.title, note: plan.note, category: plan.category }
    replaceDraft(plan && original ? { id: plan.id, existing: true, ...original, original } : emptyDraft())
  }
  function patch(fields: Partial<PlanText>) {
    const { draft, busy } = view(read())
    if (draft && !busy) {
      const next = { ...draft, ...fields }
      replaceDraft(next)
      pads.get(read().selected)?.write(next)
    }
  }
  function cancel() {
    if (read().busy) return
    pads.get(read().selected)?.write()
    replaceDraft(read().current?.plans.length ? undefined : emptyDraft())
  }

  async function open(day: string) {
    if (read().busy) return
    // Keep the existing page visible during a same-day invalidation.
    const previous = read().current
    update({ selected: day, busy: true, current: previous?.day === day ? previous : undefined, message: '', reload: false })
    try {
      const current = await repo.read(day)
      const recovered = await restore(day)
      const { drafts } = read()
      let draft: Draft | undefined = drafts[day] ?? recovered
      const original = draft?.original
      const saved = current.plans.find((item) => item.id === draft?.id)
      let message = ''
      if (draft && original && (!saved || original.title !== saved.title || original.note !== saved.note || original.category !== saved.category)) {
        // Editing a deleted or externally changed plan must never overwrite it.
        draft = { ...emptyDraft(), title: draft.title, note: draft.note, category: draft.category }
        message = '原计划已变更，保留了你的草稿。记下后会新增一条计划。'
      }
      if (draft && !draft.existing && !draft.title && !draft.note && !draft.category && current.plans.length) draft = undefined
      draft ??= current.plans.length ? undefined : emptyDraft()
      const next = { ...drafts }
      if (draft) next[day] = draft
      else delete next[day]
      update({ current, message, busy: false, drafts: next })
    } catch (e) {
      update({
        busy: false,
        reload: true,
        message: errors[String(e)] ?? '没有读到本机手帐，请检查存储空间和访问权限。',
      })
    }
  }
  async function change(operation: (day: Day) => Promise<Day>, close = false, again = false) {
    const { current, busy, reload } = read()
    if (!current || busy || reload) return false
    update({ busy: true, message: '' })
    try {
      const saved = await operation(current)
      if (close) replaceDraft(again || !saved.plans.length ? emptyDraft() : undefined)
      update({ current: saved, busy: false })
      return true
    } catch (e) {
      const code = String(e)
      update({
        busy: false,
        reload: ['stale', 'missing', 'newer_database'].includes(code),
        message: errors[code] ?? '未能保存到本机，原内容已保留。请检查磁盘空间后重试。',
      })
      return false
    }
  }
  function commit(draft: Draft, value: PlanText | null, again = false) {
    return change(async ({ day, revision }) => {
      const pad = pads.get(day)
      const id = draft.id
      const version = await pad?.prepare(draft)
      const result = value
        ? await repo.save({ day, revision, id, value }, version)
        : await repo.remove({ day, revision, id, value }, version)
      pad?.consumed(version)
      return result
    }, true, again)
  }
  async function save(again = false) {
    const { draft, busy, reload } = view(read())
    if (!draft || busy || reload) return false
    const value = {
      title: draft.title.trim().replace(/[\r\n]+/g, ' '),
      note: draft.note.trim(),
      ...(draft.category && { category: draft.category }),
    }
    const message = textProblem(value)
    if (message) {
      update({ message })
      return false
    }
    return commit(draft, value, again)
  }
  function remove() {
    const { draft } = view(read())
    if (draft?.existing) return commit(draft, null)
  }
  function prioritize(plan: Plan) {
    return change(({ day, revision }) => repo.prioritize({ day, revision, id: plan.id, value: !plan.priority }))
  }
  function complete(plan: Plan) {
    return change(({ day, revision }) => repo.complete({ day, revision, id: plan.id, value: !plan.completed }))
  }

  async function editCategories(edit: CategoryEdit, commit: () => Promise<CategoryUpdate>) {
    if (read().busy) throw 'unavailable'
    update({ busy: true })
    try {
      // Finish writes queued by the last keystroke before the global transaction.
      await Promise.all([...pads.values()].map(pad => pad.flush()))
      const saved = await commit()
      for (const [day, revision] of Object.entries(saved.drafts)) pads.get(day)?.revised(revision)
      const { drafts, current } = read()
      const next = { ...drafts }
      for (const [day, draft] of Object.entries(drafts)) {
        next[day] = recategorize(draft, edit)
        if (draft.original?.category === edit.from) {
          next[day] = { ...next[day], original: recategorize(draft.original, edit) }
        }
      }
      update({ drafts: next })
      if (current) {
        const revision = saved.days[current.day]
        if (revision === current.revision + 1) {
          update({ current: { ...current, revision, plans: current.plans.map(item => recategorize(item, edit)) } })
        } else if (revision || current.plans.some(p => p.category === edit.from)) {
          // A concurrent writer advanced this day. Never adopt its revision
          // without its content, even though the catalogue edit did commit.
          update({ reload: true, message: errors.stale })
        }
      }
      return saved.revision
    } finally {
      update({ busy: false })
    }
  }
  return { read, subscribe, edit, patch, cancel, open, save, remove, prioritize, complete, editCategories }
}

export function usePlanner(repo: PlanRepository, initialDay: string) {
  const [store] = useState(() => createPlanner(repo, initialDay))
  return { ...store, ...view(useSyncExternalStore(store.subscribe, store.read)) }
}
export type Planner = ReturnType<typeof usePlanner>
