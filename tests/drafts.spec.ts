import { describe, expect, it, vi } from 'vitest'
import { createDraftPad, type Draft } from '../src/features/plans/drafts'
import { createPlanner, view } from '../src/features/plans/usePlanner'
import type { Plan, PlanRepository } from '../src/features/plans/model'
import type { PageRepository } from '../src/platform/pages'

const day = '2026-12-26'
const draft: Draft = { title: '明天', note: '接着看第二页', id: crypto.randomUUID(), existing: false }

function memory() {
  const pages = new Map<string, { revision: number; page: unknown }>()
  const repo: PageRepository = {
    async get<T>(key: string) {
      const item = pages.get(key)
      return { revision: item?.revision ?? 0, page: (item?.page ?? null) as T | null }
    },
    async save(revision, page) {
      const key = 'draft:' + (page as {day:string}).day
      if (revision !== (pages.get(key)?.revision ?? 0)) throw 'stale'
      pages.set(key, { revision: revision + 1, page })
      return revision + 1
    },
  }
  return repo
}
function fixture(pages: PageRepository, plans: Plan[] = []) {
  return {
    draftPages: pages,
    read: vi.fn<PlanRepository['read']>(async (date) => ({ day: date, plans: date === day ? plans : [], revision: 1 })),
    save: vi.fn<PlanRepository['save']>(async () => ({ day, plans, revision: 2 })),
    prioritize: vi.fn<PlanRepository['prioritize']>(),
    remove: vi.fn<PlanRepository['remove']>(),
    complete: vi.fn<PlanRepository['complete']>(),
  }
}

describe('device-only plan drafts', () => {
  it('flushes pending text before a category change and retains local state on rollback', async () => {
    const pages = memory()
    const plan = { ...draft, category:'数学', priority:false, completed:false }
    const store = createPlanner(fixture(pages,[plan]),day)
    await store.open(day)
    store.edit(plan)
    store.patch({title:'新文字'})
    store.patch({note:'最后一次输入'})
    const edit = {from:'数学',to:'高等数学'}
    await expect(store.editCategories(edit, async () => {
      const saved = await pages.get<{draft:Draft}>('draft:' + day)
      expect(saved.page?.draft.note).toBe('最后一次输入')
      throw 'unavailable'
    })).rejects.toBe('unavailable')
    expect(store.read().busy).toBe(false)
    expect(view(store.read()).draft?.category).toBe('数学')
    await store.editCategories(edit, async () => {
      const saved = await pages.get<{day:string;draft:Draft}>('draft:' + day)
      const revision = await pages.save(saved.revision,saved.page)
      return {revision:1, days:{[day]:2}, drafts:{[day]:revision}}
    })
    const state = view(store.read())
    expect(state.current?.revision).toBe(2)
    expect(state.rows[0].category).toBe('高等数学')
    expect(state.draft).toMatchObject({category:'高等数学',original:{category:'高等数学'},title:'新文字',note:'最后一次输入'})
    store.patch({note:'还能继续写'})
    await store.editCategories({from:'英语'}, async () => ({revision:2,days:{},drafts:{}}))
    expect(view(store.read()).draftStatus).toBe('saved')
  })
  it('does not silently adopt a concurrent day or draft revision', async () => {
    const plan = { ...draft, category:'数学', priority:false, completed:false }
    const store = createPlanner(fixture(memory(),[plan]),day)
    await store.open(day)
    store.edit(plan)
    store.patch({title:'保留我的修改'})
    await store.editCategories({from:'数学'}, async () => ({revision:1,days:{[day]:4},drafts:{[day]:3}}))
    const state = view(store.read())
    expect(state.reload).toBe(true)
    expect(state.current?.revision).toBe(1)
    expect(state.draft?.title).toBe('保留我的修改')
    expect(state.draftStatus).toBe('conflict')
    expect(await store.save()).toBe(false)
  })
  it('coalesces edits, flushes the final value and cannot resurrect a cancelled draft', async () => {
    const repo = memory()
    const writes = vi.spyOn(repo, 'save')
    const pad = createDraftPad(repo, day, vi.fn())
    await pad.open()
    pad.write(draft)
    pad.write({ ...draft, title: '第二次输入' })
    pad.write({ ...draft, title: '保存最后一次输入' })
    expect(await pad.prepare(draft)).toBe(2)
    expect(writes).toHaveBeenCalledTimes(2)
    const next = createDraftPad(repo, day, vi.fn())
    expect((await next.open())?.title).toBe('保存最后一次输入')
    next.write(draft)
    next.write()
    expect(await next.prepare(draft)).toBeUndefined()
    expect(await createDraftPad(repo, day, vi.fn()).open()).toBeUndefined()
  })
  it('protects another window from a late write, save or cancel', async () => {
    const repo = memory()
    const first = createDraftPad(repo, day, vi.fn())
    const status = vi.fn()
    const other = createDraftPad(repo, day, status)
    await Promise.all([first.open(), other.open()])
    first.write(draft)
    await first.prepare(draft)
    other.write({ ...draft, note: '另一窗口的内容' })
    expect(await other.prepare(draft)).toBeUndefined()
    expect(status).toHaveBeenLastCalledWith('conflict')
    other.write()
    expect(await createDraftPad(repo, day, vi.fn()).open()).toEqual(draft)
  })
  it('restores dated drafts on restart and turns external changes into a separate item', async () => {
    const repo = memory()
    const original = { title: '原计划', note: '原便签', id: draft.id, completed: false, priority: false }
    const first = createPlanner(fixture(repo, [original]), day)
    await first.open(day)
    first.edit(original)
    first.patch({ note: '我在修改' })
    await first.open('2026-12-27')
    first.patch({ title: '明天的行程' })
    const saved = fixture(repo, [{ ...original, note: '另一窗口已保存' }])
    const second = createPlanner(saved, day)
    await second.open(day)
    expect(view(second.read()).draft).toMatchObject({ existing: false, note: '我在修改' })
    expect(view(second.read()).draft?.id).not.toBe(original.id)
    expect(view(second.read()).message).toContain('新增')
    await second.save()
    expect(saved.save.mock.calls[0][1]).toBe(2)
    await second.open('2026-12-27')
    expect(view(second.read()).draft?.title).toBe('明天的行程')
  })
  it('retains input and reports storage failures without claiming it was saved', async () => {
    const repo = memory()
    vi.spyOn(repo, 'save').mockRejectedValueOnce('unavailable')
    const store = createPlanner(fixture(repo), day)
    await store.open(day)
    store.patch({ title: '未能落盘' })
    await vi.waitFor(() => expect(view(store.read()).draftStatus).toBe('failed'))
    expect(view(store.read()).draft?.title).toBe('未能落盘')
    store.patch({ title: '再次尝试' })
    await vi.waitFor(() => expect(view(store.read()).draftStatus).toBe('saved'))
  })
})
