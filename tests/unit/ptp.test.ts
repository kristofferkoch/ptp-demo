import { describe, it, expect } from 'vitest'
import {
  computeOffsetFromMaster,
  computeMeanPathDelay,
  asymmetryError,
  computePTPResult,
  formatNs,
} from '../../src/lib/ptp'

describe('computeOffsetFromMaster', () => {
  it('returns zero when slave and master are in sync', () => {
    // Perfect sync: t2-t1 = t4-t3 (symmetric delay, no offset)
    const ts = { t1: 0n, t2: 100n, t3: 200n, t4: 300n }
    expect(computeOffsetFromMaster(ts)).toBe(0n)
  })

  it('returns positive offset when slave clock is ahead', () => {
    // delay = 100ns, offset = +50ns
    // t2 = t1 + 100 + 50 = 150, t4 = t3 + 100 - 50 = 250
    const ts = { t1: 0n, t2: 150n, t3: 200n, t4: 250n }
    expect(computeOffsetFromMaster(ts)).toBe(50n)
  })

  it('returns negative offset when slave clock is behind', () => {
    // delay = 100ns, offset = -50ns
    // t2 = t1 + 100 - 50 = 50, t4 = t3 + 100 + 50 = 350
    const ts = { t1: 0n, t2: 50n, t3: 200n, t4: 350n }
    expect(computeOffsetFromMaster(ts)).toBe(-50n)
  })

  it('handles large nanosecond values without overflow', () => {
    // Simulate timestamps near 2^53 (beyond JS float precision) — bigint handles it
    const base = 9_000_000_000_000_000n
    const ts = { t1: base, t2: base + 150n, t3: base + 200n, t4: base + 250n }
    expect(computeOffsetFromMaster(ts)).toBe(50n)
  })

  it('is zero when delays are symmetric regardless of absolute times', () => {
    const ts = { t1: 1_000_000n, t2: 1_000_500n, t3: 2_000_000n, t4: 2_000_500n }
    expect(computeOffsetFromMaster(ts)).toBe(0n)
  })
})

describe('computeMeanPathDelay', () => {
  it('computes correct mean path delay', () => {
    // delay = 100ns, offset = +50ns
    const ts = { t1: 0n, t2: 150n, t3: 200n, t4: 250n }
    expect(computeMeanPathDelay(ts)).toBe(100n)
  })

  it('equals one-way delay when path is symmetric', () => {
    const ts = { t1: 0n, t2: 100n, t3: 200n, t4: 300n }
    expect(computeMeanPathDelay(ts)).toBe(100n)
  })

  it('is always non-negative for valid timestamps', () => {
    const ts = { t1: 0n, t2: 200n, t3: 300n, t4: 400n }
    expect(computeMeanPathDelay(ts) >= 0n).toBe(true)
  })
})

describe('asymmetryError', () => {
  it('returns half the asymmetry as residual error', () => {
    expect(asymmetryError(200n)).toBe(100n)
    expect(asymmetryError(-200n)).toBe(-100n)
    expect(asymmetryError(0n)).toBe(0n)
  })

  it('has linear relationship to asymmetry', () => {
    expect(asymmetryError(400n)).toBe(2n * asymmetryError(200n))
  })
})

describe('computePTPResult', () => {
  it('marks result valid when delay is positive', () => {
    const ts = { t1: 0n, t2: 150n, t3: 200n, t4: 250n }
    const result = computePTPResult(ts)
    expect(result.valid).toBe(true)
    expect(result.offsetNs).toBe(50n)
    expect(result.meanPathDelayNs).toBe(100n)
  })

  it('marks result invalid when computed delay is zero or negative', () => {
    // t2-t1 = 0, t4-t3 = 0 → MPD = 0
    const ts = { t1: 0n, t2: 0n, t3: 0n, t4: 0n }
    const result = computePTPResult(ts)
    expect(result.valid).toBe(false)
  })
})

describe('formatNs', () => {
  it('formats sub-microsecond values in ns', () => {
    expect(formatNs(500)).toMatch(/ns/)
  })
  it('formats microsecond range values in µs', () => {
    expect(formatNs(1500)).toMatch(/µs/)
  })
  it('formats millisecond range values in ms', () => {
    expect(formatNs(1_500_000)).toMatch(/ms/)
  })
  it('formats second range values in s', () => {
    expect(formatNs(2_000_000_000)).toMatch(/s/)
  })
  it('accepts bigint input', () => {
    expect(() => formatNs(100n)).not.toThrow()
  })
})
