import { describe, expect, it, vi } from 'vitest'
import { createPage } from '../src/features/usePage'
import type { PageRepository } from '../src/platform/pages'

describe('versioned notebook pages', () => {
  const journal = { kind: 'journal', day: '2026-12-25', body: '' }
  it('keeps the previous snapshot on conflict and requires a fresh read', async () => {
    const get = vi.fn().mockResolvedValue({ revision: 4, page: journal })
    const save = vi.fn().mockRejectedValueOnce('stale').mockResolvedValue(6)
    const page = createPage(journal, { get, save })
    await page.load()
    expect(get).toHaveBeenCalledWith('journal:2026-12-25')
    const draft = { ...journal, body: '写完了第三章' }
    expect(await page.save(draft)).toBe(false)
    expect(page.read().data.body).toBe('')
    expect(await page.save(draft)).toBe(false)
    expect(save).toHaveBeenCalledTimes(1)
    get.mockResolvedValueOnce({ revision: 5, page: journal })
    await page.load()
    expect(await page.save(draft)).toBe(true)
    expect(save).toHaveBeenLastCalledWith(5, draft)
  })
  it('blocks edits before load and serializes concurrent saves', async () => {
    const repo: PageRepository = {
      get: async () => ({ revision: 0, page: null }),
      save: async (revision) => revision + 1,
    }
    const page = createPage(journal, repo)
    expect(await page.save(journal)).toBe(false)
    await page.load()
    expect(await Promise.all([page.save(journal), page.save(journal)])).toEqual([true, false])
  })
  it('notifies subscribers at both ends of IPC and releases them on unmount', async () => {
    const page = createPage(journal, {
      get: async () => ({ revision: 0, page: null }),
      save: async (revision) => revision + 1,
    })
    const snapshots: boolean[] = []
    const unsubscribe = page.subscribe(() => snapshots.push(page.read().busy))
    await page.load()
    await page.save({ ...journal, body: '试写' })
    expect(snapshots).toEqual([true, false, true, false])
    unsubscribe()
    await page.save(journal)
    expect(snapshots).toHaveLength(4)
  })
})
