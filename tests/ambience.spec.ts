import { afterEach, expect, it, vi } from 'vitest'
import { joinLoop, loadMix, mixKey } from '../src/features/focus/ambience'

afterEach(() => vi.unstubAllGlobals())

it('starts silent and treats invalid or unavailable device preferences as off', () => {
  const off = { sound: 'off', volume: 30 }
  expect(loadMix()).toEqual(off)
  for (const value of ['{', null, {}, { sound: '__proto__', volume: 40 }, { sound: 'white', volume: -1 },
    { sound: 'sea', volume: 101 }, { sound: 'rain', volume: '15' }, { sound: 'off', volume: 5.2 }]) {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(value) })
    expect(loadMix()).toEqual(off)
  }
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied') } })
  expect(loadMix()).toEqual(off)
})

it('stores the sound and its own volume, never a playing state or alarm setting', () => {
  const getItem = vi.fn(() => JSON.stringify({ sound: 'birds', volume: 0, playing: true, bell: true }))
  vi.stubGlobal('localStorage', { getItem })
  expect(loadMix()).toEqual({ sound: 'birds', volume: 0 })
  expect(getItem).toHaveBeenCalledWith(mixKey)
})

it('retires the synthetic beds without starting a new recording on the user’s behalf', () => {
  for (const sound of ['white', 'brown', 'rain', 'sea', 'birds', 'fire']) {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ sound, volume: 47 }) })
    expect(loadMix()).toEqual({ sound: ['white', 'brown'].includes(sound) ? 'off' : sound, volume: 47 })
  }
})

it('joins consecutive decoded samples at the seam in both channels', () => {
  const channels = [1, -1].map(sign => Float32Array.from({ length: 600 }, (_, n) => sign * n / 1000))
  const buffer = { length: 600, sampleRate: 100, numberOfChannels: 2,
    getChannelData: (channel: number) => channels[channel] } as AudioBuffer
  expect(joinLoop(buffer)).toEqual({ start: 2.12, end: 5.88 })
  for (const [i, samples] of channels.entries()) {
    const sign = i ? -1 : 1
    expect(samples[388]).toBeCloseTo(sign * .388)
    expect(samples[587]).toBeCloseTo(sign * .211)
    expect(samples[212]).toBeCloseTo(sign * .212)
  }
  expect(() => joinLoop({ ...buffer, length: 405 })).toThrow()
})
