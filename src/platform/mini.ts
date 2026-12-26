import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import type { Skin } from '../features/skins/appearance'
import type { PhotoTone } from '../features/skins/palette'
import type { Timer } from '../features/focus/timer'
import { desktop } from './notebook'

export type MiniTheme = { skin: Skin; dark: boolean; tone: PhotoTone | null }
export type MiniTimer = Omit<Timer, 'source'> & MiniTheme & { minutes: number; busy: boolean; error: boolean }
export type MiniAction = 'ready' | 'pause' | 'resume' | 'return' | 'close' | 'drag'
export const canFloat = isTauri() && desktop
export const floating = canFloat && getCurrentWebviewWindow().label === 'focus-mini'
export const syncWindow = (timer: MiniTimer | null, show = false) => invoke<void>('focus_window', { timer, show })
export const control = (action: MiniAction) => invoke<void>('mini_action', { action })
export const listenMini = <T,>(receive: (value: T) => void) =>
  getCurrentWebviewWindow().listen<T>('daybreak-mini', ({ payload }) => receive(payload))
