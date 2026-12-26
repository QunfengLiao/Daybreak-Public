import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import type { Timer } from '../features/focus/timer'
import { desktop } from './notebook'

export type MiniTimer = Omit<Timer, 'source'> & { minutes: number; busy: boolean; dark: boolean; error: boolean }
export type MiniAction = 'ready' | 'pause' | 'resume' | 'return' | 'close' | 'drag'
export const canFloat = isTauri() && desktop
export const floating = canFloat && getCurrentWebviewWindow().label === 'focus-mini'
export const syncWindow = (timer: MiniTimer | null, show = false) => invoke<void>('focus_window', { timer, show })
export const control = (action: MiniAction) => invoke<void>('mini_action', { action })
export const listenMini = <T,>(receive: (value: T) => void) =>
  getCurrentWebviewWindow().listen<T>('daybreak-mini', ({ payload }) => receive(payload))
