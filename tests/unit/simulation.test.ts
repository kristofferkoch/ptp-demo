import { describe, it, expect } from 'vitest'
import { runSimulation } from '../../src/lib/simulation'
import { DEFAULT_SIM_CONFIG } from '../../src/types/ptp'

const base = { ...DEFAULT_SIM_CONFIG, initialOffsetNs: 0, jitterNs: 0 }

describe('runSimulation — slave oscillator', () => {
  it('a perfect oscillator with no offset stays locked at zero', () => {
    const snaps = runSimulation({ ...base, oscillatorPpb: 0, oscillatorWanderPpb: 0 })
    expect(Math.abs(snaps[snaps.length - 1].trueOffsetNs)).toBeLessThan(1)
  })

  it('rejects a constant frequency error — offset still converges near zero', () => {
    const snaps = runSimulation({ ...base, oscillatorPpb: 200, oscillatorWanderPpb: 0 })
    expect(Math.abs(snaps[snaps.length - 1].trueOffsetNs)).toBeLessThan(50)
  })

  it('settles to a correction that counters the oscillator drift', () => {
    const osc = 200
    const snaps = runSimulation({ ...base, oscillatorPpb: osc, oscillatorWanderPpb: 0 })
    const tail = snaps.slice(-10)
    const avgCorrection = tail.reduce((a, s) => a + s.correctionNs, 0) / tail.length
    // With a 1 s interval the servo must remove ~osc ns each tick to hold lock.
    expect(Math.abs(avgCorrection - osc)).toBeLessThan(10)
  })

  it('instability (wander) leaves a larger residual rate error than a stable clock', () => {
    const residual = (wander: number) => {
      const s = runSimulation({ ...base, oscillatorWanderPpb: wander })
      const n = s.length
      const a = s[n - 21], b = s[n - 1]
      return Math.abs((b.trueOffsetNs - a.trueOffsetNs) / (b.elapsedSec - a.elapsedSec))
    }
    expect(residual(60)).toBeGreaterThan(residual(0))
  })

  it('is deterministic for a given seed', () => {
    const cfg = { ...base, oscillatorWanderPpb: 30 }
    const a = runSimulation(cfg)
    const b = runSimulation(cfg)
    expect(a[a.length - 1].trueOffsetNs).toBe(b[b.length - 1].trueOffsetNs)
  })
})
