import { invoke } from '@tauri-apps/api/core'
import type { CategoryEdit } from '../features/focus/statistics'
import type { Focus } from '../features/focus/timer'

export interface Snapshot<T> {
  revision: number
  page: T | null
}

export interface PageRepository {
  get<T>(key: string): Promise<Snapshot<T>>
  save<T>(revision: number, page: T): Promise<number>
}

export const pages: PageRepository = {
  get: key => invoke('get_page', { key }),
  save: (revision, page) => invoke('save_page', { revision, page }),
}

export interface CategoryUpdate {
  revision: number
  days: Record<string, number>
  drafts: Record<string, number>
}

export const saveCategory = (revision: number, page: Focus, change: CategoryEdit) =>
  invoke<CategoryUpdate>('edit_category', { revision, page, change })

export type PrivacyAction = 'status' | 'open' | 'enable' | 'disable' | 'close'
export const cyclePrivacy = (action: PrivacyAction, today: string) =>
  invoke<{ enabled: boolean; due: boolean }>('cycle_privacy', { action, today })
