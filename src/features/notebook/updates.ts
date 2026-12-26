import type { Progress, UpdateInfo, UpdateRequest } from '../../platform/updates'
import { observable } from '../usePage'

type Phase = 'loading' | 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'ready' | 'installing'
type State = { phase: Phase; automatic: boolean; info?: UpdateInfo; progress?: Progress; error: string }

const messages: Record<string, string> = {
  unpublished: '暂未找到公开的更新清单，请稍后再试。',
  manifest: '更新清单不适用于这台电脑，请稍后重试。',
  oversize: '更新文件超出大小限制，已停止下载。',
  signature: '更新包未通过签名或版本校验，已拒绝安装。',
  install: '无法安装更新，请检查剩余空间和安装权限。',
  capture: '请先保存或关闭快速记录小窗。',
  busy: '正在处理另一次更新，请稍后重试。',
  stale: '可用版本有变化，请重新检查。',
  network: '暂时无法连接更新服务。你可以继续离线使用手帐。',
}

export function createUpdater(request: UpdateRequest, automatic: boolean) {
  const store = observable<State>({ phase: 'loading', automatic, error: '' })
  const { read, update } = store

  async function load() {
    try {
      const info = await request({ kind: 'status' })
      update({ info, phase: info.release?.ready ? 'ready' : info.release ? 'available' : 'idle', error: '' })
    } catch {
      update({ phase: 'idle', error: '未能读取更新设置，请重试。' })
    }
  }

  async function check(background = false) {
    const { phase, info, automatic } = read()
    if (!info || info.channel !== 'stable' || !['idle', 'available', 'current'].includes(phase)) return
    if (background && !automatic) return
    update({ phase: 'checking', error: '', progress: undefined })
    try {
      const next = await request({ kind: 'check' })
      update({ info: next, phase: next.release ? 'available' : 'current' })
      if (background && read().automatic && next.release) await download()
    } catch (e) {
      update({ phase: 'idle', info: { ...info, release: null }, error: messages[String(e)] ?? '暂时无法检查更新。' })
    }
  }

  async function download() {
    const { phase, info } = read()
    if (phase !== 'available' || !info?.release) return
    update({ phase: 'downloading', error: '', progress: undefined })
    try {
      const next = await request({ kind: 'download', version: info.release.version }, (progress) => {
        if (read().phase === 'downloading') update({ progress })
      })
      if (!next.release?.ready || next.release.version !== info.release.version) throw 'stale'
      update({ phase: 'ready', info: next, progress: undefined })
    } catch (e) {
      // Bad signatures and changed versions require fresh metadata before retry.
      const reset = ['stale', 'signature', 'oversize'].includes(String(e))
      update({
        phase: reset ? 'idle' : 'available',
        info: reset ? { ...info, release: null } : info,
        error: messages[String(e)] ?? '下载未完成，请重试。',
        progress: undefined,
      })
    }
  }

  async function install(blocked: string) {
    const { phase, info } = read()
    if (blocked || phase !== 'ready' || !info?.release?.ready) return
    update({ phase: 'installing', error: '' })
    try {
      await request({ kind: 'install', version: info.release.version })
    } catch (e) {
      update({
        phase: e === 'stale' ? 'idle' : 'ready',
        info: e === 'stale' ? { ...info, release: null } : info,
        error: messages[String(e)] ?? messages.install,
      })
    }
  }

  return { ...store, load, check, download, install }
}
