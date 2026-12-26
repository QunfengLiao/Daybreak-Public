import { describe, expect, it } from 'vitest'
import { bindingPose, leafPose } from '../src/components/paperMotion'

describe('turning a printed leaf', () => {
  it('keeps the outside edge under the drag in both directions, including across the spine', () => {
    const width = 1433.5
    for (const direction of [-1, 1]) {
      for (const fraction of [0, .125, .42, .499, .5, .501, .875, 1]) {
        const pose = leafPose(fraction, direction, width, .7, 7)
        const x = width / 2 + pose.edge
        expect(x).toBeCloseTo((direction > 0 ? 1 - fraction : fraction) * width)
        expect(pose.back).toBe(fraction > .5)
        expect(pose.side).toBe(fraction > .5 ? -direction : direction)
      }
    }
  })

  it('follows the grip and flattens without a jump when the page changes faces', () => {
    const at = (t: number, grip: number) => leafPose(t, 1, 980, grip, 7)
    expect(at(.5, 1).rise).toBeGreaterThan(0)
    expect(at(.5, -1).rise).toBeCloseTo(-at(.5, 1).rise)
    expect(at(.4999, 1).rise).toBeCloseTo(at(.5001, 1).rise)
    for (const t of [0, 1]) {
      expect(at(t, 1).height).toBe(1)
      expect(at(t, 1).rise).toBeCloseTo(0)
      expect(at(t, 1).lift).toBeCloseTo(0)
    }
  })
})

describe('closing the notebook', () => {
  it('keeps the spine and the two boards connected through contact and landing', () => {
    for (const width of [320, 390, 821, 1060, 1640]) {
      const single = width <= 820
      for (let i = 0; i <= 100; i++) {
        const t = i / 100
        const { front, rear, page, spine } = bindingPose(t, width, single)
        expect(front).toBeGreaterThanOrEqual(rear)
        expect(rear).toBeGreaterThanOrEqual(0)
        expect(front + rear).toBeLessThanOrEqual(Math.PI + 1e-7)
        if (t >= .575) {
          // The ends of both boards travel together after contact.
          expect(spine - page * Math.cos(front)).toBeCloseTo(spine + page * Math.cos(rear))
          expect(Math.sin(front)).toBeCloseTo(Math.sin(rear))
        }
        // Neither view collapses into a vertical hairline.
        expect(Math.cos(rear)).toBeGreaterThan(.45)
      }
    }
  })

  it('leads with the front board and lands on one page, in either direction', () => {
    const raised = bindingPose(.32, 1060, false)
    expect(raised.front).toBeGreaterThan(raised.rear)
    expect(raised.showCover).toBe(false)
    expect(bindingPose(.44, 1060, false).showCover).toBe(true)
    for (const [width, single] of [[390, true], [1060, false]] as const) {
      const flat = bindingPose(1, width, single)
      expect(flat.spine).toBeCloseTo(single ? 0 : -width / 4)
      expect(flat.page).toBe(single ? width : width / 2)
      expect(flat.lift).toBeCloseTo(0)
      if (!single) {
        expect(bindingPose(0, width, false, true).cloth).toBe(flat.cloth)
        expect(bindingPose(1, width, false, true).left).toBe(bindingPose(0, width, false).left)
      }
    }
  })
})
