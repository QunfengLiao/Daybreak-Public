import { useEffect, useState, useSyncExternalStore } from 'react'
import { pages, type PageRepository } from '../platform/pages'

// Publish one immutable snapshot per change. The store also serializes commands
// between an input event and the next React render.
export function observable<S>(initial: S) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    read: () => state,
    update(patch: Partial<S>) {
      state = { ...state, ...patch }
      listeners.forEach((notify) => notify())
    },
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
  }
}

export function createPage<T extends { kind: string }>(initial: T, repo: PageRepository = pages) {
  const key = initial.kind === 'journal' && 'day' in initial ? 'journal:' + initial.day : initial.kind
  const store = observable({ data: initial, ready: false, busy: false, error: '' })
  let revision = 0
  async function load() {
    if (store.read().busy) return false
    store.update({ busy: true })
    try {
      const saved = await repo.get<T>(key)
      revision = saved.revision
      store.update({ data: saved.page ?? initial, ready: true, error: '', busy: false })
      return true
    } catch (e) {
      store.update({
        busy: false,
        error: e === 'newer_database' ? '请用更新的 Daybreak 打开这本手帐。' : '暂时无法读取本机内容。',
      })
      return false
    }
  }
  async function save(page: T, commit?: (revision: number) => Promise<number>) {
    if (store.read().busy || !store.read().ready) return false
    store.update({ busy: true })
    try {
      revision = await (commit ? commit(revision) : repo.save(revision, page))
      store.update({ data: page, busy: false, error: '' })
      return true
    } catch (e) {
      store.update({
        busy: false,
        ready: e !== 'stale',
        error:
          e === 'stale'
            ? '另一窗口有新修改，请重新读取。'
            : e === 'invalid_page'
              ? '内容格式有误，请检查后重试。'
              : '未能保存，请检查本机存储空间后重试。',
      })
      return false
    }
  }
  return { ...store, load, save }
}

export function usePage<T extends { kind: string }>(initial: T, repo?: PageRepository) {
  const [store] = useState(() => createPage(initial, repo))
  const state = useSyncExternalStore(store.subscribe, store.read)
  useEffect(() => {
    void store.load()
  }, [store])
  return { ...state, read: store.read, load: store.load, save: store.save }
}
