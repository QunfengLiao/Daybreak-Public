import { describe, expect, it, vi } from 'vitest'
import { createUpdater } from '../src/features/notebook/updates'
import type { UpdateInfo, UpdateRequest } from '../src/platform/updates'

const local: UpdateInfo = { current: '1.0.0', channel: 'stable', release: null }
const release = { version: '1.1.0', notes: '更新说明', ready: false }
const offered = { ...local, release }
const ready = { ...local, release: { ...release, ready: true } }

function fixture(auto = true) {
  const request = vi.fn<UpdateRequest>().mockImplementation(async (action, progress) => {
    if (action.kind === 'check') return offered
    if (action.kind === 'download') {
      progress?.({ received: 12, total: 24 })
      return ready
    }
    return local
  })
  return { request, updater: createUpdater(request, auto) }
}

describe('desktop update flow', () => {
  it('downloads in the background but waits for explicit confirmation, saving and focus', async () => {
    const { request, updater } = fixture()
    const events: string[] = []
    updater.subscribe(() => {
      const state = updater.read()
      events.push(state.phase + ':' + (state.progress?.received ?? 0))
    })
    await updater.load()
    await Promise.all([updater.check(true), updater.check(true), updater.download()])
    expect(events).toContain('downloading:12')
    expect(updater.read().phase).toBe('ready')
    await updater.install('请先结束本次专注')
    await updater.check(true)
    expect(request.mock.calls.map(([a]) => a.kind)).toEqual(['status', 'check', 'download'])
    await Promise.all([updater.install(''), updater.install('')])
    expect(request.mock.calls.at(-1)?.[0]).toEqual({ kind: 'install', version: release.version })
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('honors the automatic setting and allows manual checks without downloading', async () => {
    const { request, updater } = fixture(false)
    await updater.load()
    await updater.check(true)
    expect(request).toHaveBeenCalledTimes(1)
    await updater.check()
    expect(updater.read().phase).toBe('available')
    await updater.install('')
    expect(request).toHaveBeenCalledTimes(2)
    await updater.download()
    expect(updater.read().phase).toBe('ready')
  })

  it('does not start a pending background download if switched off during the check', async () => {
    const { updater, request } = fixture()
    await updater.load()
    const task = updater.check(true)
    updater.update({ automatic: false })
    await task
    expect(updater.read().phase).toBe('available')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it.each(['development', 'trial', 'portable'] as const)('never queries the release feed from %s', async (channel) => {
    const { request, updater } = fixture()
    request.mockResolvedValueOnce({ ...local, channel })
    await updater.load()
    await updater.check()
    await updater.check(true)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('reports an offline check and recovers without exposing raw errors', async () => {
    const { request, updater } = fixture()
    await updater.load()
    request.mockRejectedValueOnce(new Error('sensitive local path'))
    await updater.check()
    expect(updater.read().error).toBe('暂时无法检查更新。')
    request.mockResolvedValueOnce(local)
    await updater.check()
    expect(updater.read()).toMatchObject({ phase: 'current', error: '' })
  })

  it('rejects a failed verification and fetches fresh metadata on retry', async () => {
    const { request, updater } = fixture()
    await updater.load()
    await updater.check()
    request.mockRejectedValueOnce('signature')
    await updater.download()
    expect(updater.read()).toMatchObject({ phase: 'idle', info: { release: null } })
    expect(updater.read().error).toContain('签名')
    await updater.install('')
    await updater.download()
    expect(request).toHaveBeenCalledTimes(3)
    await updater.check(true)
    expect(updater.read().phase).toBe('ready')
  })

  it('allows download retries and retains a verified update when quick capture is open', async () => {
    const { request, updater } = fixture()
    await updater.load()
    await updater.check()
    request.mockRejectedValueOnce('network')
    await updater.download()
    expect(updater.read().phase).toBe('available')
    await updater.download()
    request.mockRejectedValueOnce('capture')
    await updater.install('')
    expect(updater.read().phase).toBe('ready')
    expect(updater.read().error).toContain('快速记录')
    await updater.install('')
    expect(updater.read().phase).toBe('installing')
  })
})
