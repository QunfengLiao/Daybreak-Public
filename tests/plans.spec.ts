import { describe, expect, it, vi } from 'vitest'
import { dayKey, shift, weekOf, pageNumber } from '../src/features/plans/calendar'
import { textProblem, type Day, type PlanRepository } from '../src/features/plans/model'
import { createPlanner, view } from '../src/features/plans/usePlanner'

const fri = '2026-12-25'
const sat = '2026-12-26'
const empty = (day: string): Day => ({ day, revision: 0, plans: [] })
function fixture() {
  return {
    read: vi.fn<PlanRepository['read']>(async (day) => empty(day)),
    save: vi.fn<PlanRepository['save']>(async ({ day, id, value, revision }) => ({
      day,
      revision: revision + 1,
      plans: [{ id, ...value, completed: false, priority: false }],
    })),
    prioritize: vi.fn<PlanRepository['prioritize']>(),
    remove: vi.fn<PlanRepository['remove']>(),
    complete: vi.fn<PlanRepository['complete']>(),
  }
}

describe('local calendar', () => {
  it('uses the user’s civil date and weeks starting Monday', () => {
    expect(dayKey(new Date(2026, 11, 25, 0, 3))).toBe(fri)
    expect(weekOf(fri)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', fri, sat, '2026-12-27'])
    expect(weekOf('2026-12-27')).toEqual(weekOf('2026-12-21'))
  })
  it('numbers pages from the first use across leap days and year boundaries', () => {
    expect(pageNumber(sat, sat)).toBe(1)
    expect(pageNumber(sat, '2027-01-02')).toBe(8)
    expect(pageNumber('2028-02-28', '2028-03-01')).toBe(3)
  })
  it('steps across leap days and year boundaries', () => {
    expect(shift('2028-03-01', -1)).toBe('2028-02-29')
    expect(shift('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('planning', () => {
  it('round-trips a category, keeps it on a rename and allows clearing it', async () => {
    const vm = createPlanner(fixture(), fri)
    await vm.open(fri)
    vm.patch({ title: '阅读理解', category: '英语' })
    await vm.save()
    vm.edit(view(vm.read()).featured)
    expect(view(vm.read()).draft?.original?.category).toBe('英语')
    vm.patch({ title: '阅读理解第一篇' })
    await vm.save()
    expect(view(vm.read()).featured?.category).toBe('英语')
    vm.edit(view(vm.read()).featured)
    vm.patch({ category: undefined })
    await vm.save()
    expect(view(vm.read()).featured?.category).toBeUndefined()
  })

  it('shows a single item once without assigning a priority', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    vm.patch({ title: '  看书  ' })
    vm.patch({ note: '   第一页\n第二页   ' })
    await vm.save()
    expect(view(vm.read()).featured).toMatchObject({ title: '看书', note: '第一页\n第二页', priority: false })
    expect(view(vm.read()).visible).toEqual([view(vm.read()).featured])
    expect(view(vm.read()).draft).toBeUndefined()
    vm.edit(view(vm.read()).featured)
    expect(view(vm.read()).draft!.id).toBe(view(vm.read()).rows[0].id)
    expect(view(vm.read()).visible).toHaveLength(0)
  })
  it('rejects blanks before IPC and counts Unicode characters consistently', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    await vm.save()
    expect(repo.save).not.toHaveBeenCalled()
    expect(view(vm.read()).message).toContain('名称')
    expect(textProblem({ title: '🌅'.repeat(120), note: '' })).toBe('')
    expect(textProblem({ title: '🌅'.repeat(121), note: '' })).toContain('120')
    expect(textProblem({ title: '甲', note: '乙'.repeat(1001) })).toContain('1000')
  })
  it('leaves drafts on their own day and reuses the id after a failed write', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    vm.patch({ title: '今晚出发' })
    await vm.open(sat)
    expect(view(vm.read()).draft!.title).toBe('')
    vm.patch({ title: '早上看日出' })
    await vm.open(fri)
    expect(view(vm.read()).draft!.title).toBe('今晚出发')
    repo.save.mockRejectedValueOnce('unavailable')
    await vm.save()
    expect(view(vm.read()).draft!.title).toBe('今晚出发')
    expect(view(vm.read()).rows).toHaveLength(0)
    await vm.save()
    expect(repo.save.mock.calls[1][0]).toEqual(repo.save.mock.calls[0][0])
    await vm.open(sat)
    expect(view(vm.read()).draft!.title).toBe('早上看日出')
  })
  it('does not silently retry an edit against a different revision', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    vm.patch({ title: '去书店' })
    repo.save.mockRejectedValueOnce('stale')
    await vm.save()
    await vm.save()
    expect(repo.save).toHaveBeenCalledTimes(1)
    expect(view(vm.read()).reload).toBe(true)
    repo.read.mockResolvedValueOnce({ ...empty(fri), revision: 3 })
    await vm.open(fri)
    expect(view(vm.read()).draft!.title).toBe('去书店')
    await vm.save()
    expect(repo.save.mock.calls[1][0].revision).toBe(3)
  })
  it('blocks repeated submissions and page changes until the write has finished', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    vm.patch({ title: '一件事' })
    await Promise.all([vm.save(), vm.save(), vm.open(sat)])
    expect(repo.save).toHaveBeenCalledTimes(1)
    expect(view(vm.read()).selected).toBe(fri)
  })
  it('continues with a fresh id after Enter and keeps the new draft on a failed save', async () => {
    const repo = fixture()
    const vm = createPlanner(repo, fri)
    await vm.open(fri)
    vm.patch({ title: '第一件' })
    const original = view(vm.read()).draft!.id
    expect(await vm.save(true)).toBe(true)
    const next = view(vm.read()).draft!
    expect(next.title).toBe('')
    expect(next.id).not.toBe(original)
    vm.patch({ title: '第二件' })
    repo.save.mockRejectedValueOnce('unavailable')
    expect(await vm.save(true)).toBe(false)
    expect(view(vm.read()).draft).toMatchObject({ id: next.id, title: '第二件' })
    expect(view(vm.read()).visible[0].id).toBe(original)
  })

  it('isolates the destination of a cancelled drag from the active draft', async () => {
    const repo = fixture()
    const page = createPlanner(repo, fri)
    const underneath = createPlanner(repo, sat)
    await page.open(fri)
    page.patch({ title: '带上相机' })
    await underneath.open(sat)
    expect(view(page.read()).selected).toBe(fri)
    expect(view(page.read()).draft?.title).toBe('带上相机')
    expect(view(underneath.read()).draft?.title).toBe('')
    expect(repo.save).not.toHaveBeenCalled()
  })
})
