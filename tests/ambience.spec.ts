import { afterEach, expect, it, vi } from 'vitest'
import { loadMix, mixKey } from '../src/features/focus/ambience'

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
  const getItem = vi.fn(() => JSON.stringify({ sound: 'brown', volume: 0, playing: true, bell: true }))
  vi.stubGlobal('localStorage', { getItem })
  expect(loadMix()).toEqual({ sound: 'brown', volume: 0 })
  expect(getItem).toHaveBeenCalledWith(mixKey)
})
