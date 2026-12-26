import { invoke } from '@tauri-apps/api/core'

export type Activity = { day:string; plans:number; done:number; words:number; photo?:boolean }
export type JournalEntry = { day: string; excerpt: string; photo: boolean }
export const journalEntries = (query: string, before?: string) =>
  invoke<JournalEntry[]>('journal_entries', { query, before })
export type Place = { id:number; kind:'file'|'folder'|'app'; name:string; missing:boolean }
export const desktop = navigator.userAgent.includes('Windows') ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints < 5)
export const yearActivity = (year:number) => invoke<Activity[]>('year_activity',{year})
export const openNotebook = (today:string) => invoke<{firstDay:string; fresh:boolean}>('open_notebook',{today})
export const transfer = (restore:boolean) => invoke<number|null>('transfer_notebook',{restore})
export const places = (action:Place['kind']|'list'|'remove'|'open',id=0) =>
  invoke<Place[]>('manage_places',{action,id})

export type BackupSettings = { folder: string | null; lastAt: number | null; automaticDay: string | null }
export type BackupAction = 'status' | 'check' | 'choose' | 'disable'
export const backupSettings = (action: BackupAction, today: string) =>
  invoke<BackupSettings>('backup_settings', { today, action })
