import { Channel, invoke } from '@tauri-apps/api/core'

export type UpdateInfo = {
  current: string
  channel: 'stable' | 'development' | 'portable' | 'trial'
  release: { version: string; notes: string; ready: boolean } | null
}
export type Progress = { received: number; total: number | null }
type Action = { kind: 'status' | 'check' } | { kind: 'download' | 'install'; version: string }
export type UpdateRequest = (action: Action, onProgress?: (progress: Progress) => void) => Promise<UpdateInfo>

export const desktopUpdate: UpdateRequest = (action, onProgress) => {
  const progress = new Channel<Progress>()
  if (onProgress) progress.onmessage = onProgress
  return invoke<UpdateInfo>('desktop_update', { action, progress })
}
