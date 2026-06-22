import { describe, it, expect } from 'vitest'
import { compareClock, selectBestMaster, rankClocks } from '../../src/lib/bmca'
import type { ClockDataRecord } from '../../src/types/ptp'

const makeClock = (overrides: Partial<ClockDataRecord> = {}): ClockDataRecord => ({
  id: 'a',
  clockClass: 135,
  clockAccuracy: 0x21,
  priority1: 128,
  priority2: 128,
  offsetScaledLogVariance: 0xffff,
  stepsRemoved: 0,
  clockIdentity: '000000.0000.000001',
  ...overrides,
})

describe('compareClock', () => {
  it('lower priority1 wins', () => {
    const a = makeClock({ priority1: 100 })
    const b = makeClock({ priority1: 200 })
    expect(compareClock(a, b)).toBeLessThan(0)
  })

  it('lower clockClass wins when priority1 is equal', () => {
    const a = makeClock({ clockClass: 6 })   // GPS-locked
    const b = makeClock({ clockClass: 135 }) // free-running
    expect(compareClock(a, b)).toBeLessThan(0)
  })

  it('lower clockAccuracy wins when class is equal', () => {
    const a = makeClock({ clockAccuracy: 0x20 }) // 25 ns
    const b = makeClock({ clockAccuracy: 0x27 }) // 1 µs
    expect(compareClock(a, b)).toBeLessThan(0)
  })

  it('clockIdentity breaks ties lexicographically', () => {
    const a = makeClock({ clockIdentity: '000000.0000.000001' })
    const b = makeClock({ clockIdentity: '000000.0000.000002' })
    expect(compareClock(a, b)).toBeLessThan(0)
  })

  it('two identical clocks compare equal', () => {
    const a = makeClock()
    const b = makeClock()
    expect(compareClock(a, b)).toBe(0)
  })
})

describe('selectBestMaster', () => {
  it('returns null for empty list', () => {
    expect(selectBestMaster([])).toBeNull()
  })

  it('returns the single clock for a singleton list', () => {
    const c = makeClock()
    expect(selectBestMaster([c])).toBe(c)
  })

  it('selects the clock with lowest priority1', () => {
    const gm = makeClock({ id: 'gm', priority1: 50 })
    const bc = makeClock({ id: 'bc', priority1: 128 })
    const oc = makeClock({ id: 'oc', priority1: 200 })
    expect(selectBestMaster([oc, bc, gm])?.id).toBe('gm')
  })
})

describe('rankClocks', () => {
  it('returns all clocks sorted best-first', () => {
    const clocks = [
      makeClock({ id: 'c', priority1: 200 }),
      makeClock({ id: 'a', priority1: 50 }),
      makeClock({ id: 'b', priority1: 128 }),
    ]
    const ranked = rankClocks(clocks)
    expect(ranked.map(c => c.id)).toEqual(['a', 'b', 'c'])
  })
})
