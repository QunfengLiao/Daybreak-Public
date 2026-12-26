import { invoke } from '@tauri-apps/api/core'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import type { PlanText } from '../features/plans/model'
import { canFloat } from './mini'

export const capturing = canFloat && getCurrentWebviewWindow().label === 'quick-add'
export const captureKey = 'daybreak.capture.enabled'
export const openCapture = () => invoke<void>('open_capture')
export const setShortcut = (enabled: boolean) => invoke<void>('set_capture_shortcut', { enabled })
export const submitCapture = (input: { day: string; id: string; text: PlanText } | null) =>
  invoke<void>('capture_plan', { input })
export const onCaptured = (receive: (day: string) => void) =>
  getCurrentWebviewWindow().listen<string>('daybreak-added', (e) => receive(e.payload))
