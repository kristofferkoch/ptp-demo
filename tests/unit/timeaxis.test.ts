import { describe, it, expect } from 'vitest'
import { settleIndex, chooseSegments, layoutSegments } from '../../src/lib/timeaxis'

describe('settleIndex', () => {
  it('returns the last out-of-band index', () => {
    expect(settleIndex([5000, 5000, 100, 50, 10], 1000)).toBe(1)
  })
  it('is 0 when everything is within the band', () => {
    expect(settleIndex([10, -20, 5], 1000)).toBe(0)
  })
  it('handles a never-settling trace', () => {
    expect(settleIndex([100, 2000, 100, 2000], 1000)).toBe(3)
  })
})

describe('chooseSegments', () => {
  it('uses a single segment when it fits', () => {
    expect(chooseSegments(120, 200, 40, 60)).toEqual([{ startSec: 0, endSec: 120 }])
  })
  it('splits into head + tail when too long', () => {
    expect(chooseSegments(1000, 200, 40, 60)).toEqual([
      { startSec: 0, endSec: 40 },
      { startSec: 940, endSec: 1000 },
    ])
  })
})

describe('layoutSegments', () => {
  it('maps a single segment across the full width', () => {
    const { xPix, inSegment } = layoutSegments([{ startSec: 0, endSec: 100 }], 400, 20)
    expect(xPix(0)).toBe(0)
    expect(xPix(100)).toBeCloseTo(400, 6)
    expect(xPix(50)).toBeCloseTo(200, 6)
    expect(inSegment(50)).toBe(true)
  })

  it('reserves the gap and breaks the line between two segments', () => {
    const segs = [{ startSec: 0, endSec: 40 }, { startSec: 940, endSec: 1000 }]
    const { ranges, xPix, inSegment } = layoutSegments(segs, 420, 20)
    // usable width 400 split 40:60 → 160px and 240px
    expect(ranges[0].x0).toBe(0)
    expect(ranges[0].x1).toBeCloseTo(160, 6)
    expect(ranges[1].x0).toBeCloseTo(180, 6) // 160 + 20 gap
    expect(ranges[1].x1).toBeCloseTo(420, 6)
    expect(inSegment(500)).toBe(false) // in the cut-out middle
    expect(Number.isNaN(xPix(500))).toBe(true)
  })
})
