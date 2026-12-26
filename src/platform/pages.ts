import { invoke } from '@tauri-apps/api/core'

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

export type PrivacyAction = 'status' | 'open' | 'enable' | 'disable' | 'close'
export const cyclePrivacy = (action: PrivacyAction, today: string) =>
  invoke<{ enabled: boolean; due: boolean }>('cycle_privacy', { action, today })
