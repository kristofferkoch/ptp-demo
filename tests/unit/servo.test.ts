import { describe, it, expect } from 'vitest'
import { tickServo, simulateServo } from '../../src/lib/servo'
import { DEFAULT_SERVO_CONFIG } from '../../src/types/ptp'
import type { ServoState } from '../../src/types/ptp'

const freshState = (): ServoState => ({ integral: 0, lastCorrectionNs: 0 })

describe('tickServo — step threshold', () => {
  it('issues a step when |offset| > stepThresholdNs', () => {
    const result = tickServo(2_000_000, freshState(), DEFAULT_SERVO_CONFIG, 1)
    expect(result.type).toBe('step')
    expect(result.correctionNs).toBe(2_000_000)
  })

  it('issues a slew when |offset| < stepThresholdNs', () => {
    const result = tickServo(500_000, freshState(), DEFAULT_SERVO_CONFIG, 1)
    expect(result.type).toBe('slew')
  })

  it('slews (not steps) when |offset| === stepThresholdNs (boundary — strict greater-than)', () => {
    // The code uses strict > so exactly at the threshold → slew
    const result = tickServo(DEFAULT_SERVO_CONFIG.stepThresholdNs, freshState(), DEFAULT_SERVO_CONFIG, 1)
    expect(result.type).toBe('slew')
  })

  it('steps when |offset| is 1 ns above stepThresholdNs', () => {
    const result = tickServo(DEFAULT_SERVO_CONFIG.stepThresholdNs + 1, freshState(), DEFAULT_SERVO_CONFIG, 1)
    expect(result.type).toBe('step')
  })

  it('resets integrator after a step', () => {
    const result = tickServo(5_000_000, freshState(), DEFAULT_SERVO_CONFIG, 1)
    expect(result.nextState.integral).toBe(0)
  })
})

describe('tickServo — slew rate limit', () => {
  const config = { ...DEFAULT_SERVO_CONFIG, maxSlewRateNsPerSec: 100, kp: 10, ki: 1 }

  it('never exceeds maxSlewRateNsPerSec * dt', () => {
    // With kp=10 and offset=500_000 ns (below step threshold but large correction)
    // raw correction would be huge, but slew limits to 100 ns/s * 1 s = 100 ns
    const config2 = { ...config, stepThresholdNs: 1_000_000 }
    const result = tickServo(500_000, freshState(), config2, 1)
    expect(Math.abs(result.correctionNs)).toBeLessThanOrEqual(100 + 1e-9)
  })

  it('scales slew limit with dt', () => {
    const dt = 0.125 // 1/8 second sync interval
    const config2 = { ...config, stepThresholdNs: 1_000_000, maxSlewRateNsPerSec: 200 }
    const result = tickServo(500_000, freshState(), config2, dt)
    const maxExpected = 200 * dt
    expect(Math.abs(result.correctionNs)).toBeLessThanOrEqual(maxExpected + 1e-9)
  })
})

describe('tickServo — PI integrator', () => {
  it('accumulates integral when not saturated', () => {
    let state = freshState()
    // maxSlewRateNsPerSec high enough that we never clamp, so integral accumulates freely
    const config = { ...DEFAULT_SERVO_CONFIG, stepThresholdNs: 1_000_000_000, kp: 0, ki: 1, maxSlewRateNsPerSec: 1_000_000 }
    for (let i = 0; i < 5; i++) {
      const r = tickServo(1000, state, config, 1)
      state = r.nextState
    }
    // After 5 ticks of 1000 ns offset with dt=1, integral should be ~5000
    expect(state.integral).toBeCloseTo(5000, 0)
  })

  it('stops integrating (anti-windup) when winding would worsen saturation', () => {
    let state = freshState()
    // kp=0, ki=1, slew limit 500 ns/tick, constant positive error 1000 ns
    // After tick 0: integral=1000, correction=1000 → clamped → subsequent ticks freeze integral
    // because error>0 and output is saturated high (same direction → winding worsens saturation)
    const config = { ...DEFAULT_SERVO_CONFIG, stepThresholdNs: 1_000_000_000, kp: 0, ki: 1, maxSlewRateNsPerSec: 500 }
    for (let i = 0; i < 20; i++) {
      const r = tickServo(1000, state, config, 1)
      state = r.nextState
    }
    // Integral must be bounded — should not exceed a small multiple of maxSlewRate/ki
    expect(Math.abs(state.integral)).toBeLessThanOrEqual(2000)
  })

  it('clamps integrator to maxIntegral', () => {
    let state = freshState()
    const config = { ...DEFAULT_SERVO_CONFIG, stepThresholdNs: 1e12, kp: 0, ki: 1, maxIntegral: 1000 }
    for (let i = 0; i < 100; i++) {
      const r = tickServo(1000, state, config, 1)
      state = r.nextState
    }
    expect(Math.abs(state.integral)).toBeLessThanOrEqual(1000 + 1e-9)
  })
})

describe('simulateServo — convergence', () => {
  it('converges 100 000 ns offset to < 100 ns within 250 ticks', () => {
    // With the ±500 ppm ceiling the PI loop converges in a few dozen ticks.
    const snapshots = simulateServo(100_000, 250, DEFAULT_SERVO_CONFIG, 1)
    const final = snapshots[snapshots.length - 1]
    expect(Math.abs(final.trueOffsetNs)).toBeLessThan(100)
  })

  it('starts with step if initialOffset exceeds threshold', () => {
    const snapshots = simulateServo(2_000_000, 10, DEFAULT_SERVO_CONFIG, 1)
    expect(snapshots[0].adjustmentType).toBe('step')
  })

  it('settles to slew after step', () => {
    const snapshots = simulateServo(2_000_000, 10, DEFAULT_SERVO_CONFIG, 1)
    // After the step, remaining offset should be within slew range
    const afterStep = snapshots.slice(1)
    expect(afterStep.every(s => s.adjustmentType !== 'step')).toBe(true)
  })

  it('returns ticks snapshots', () => {
    const snapshots = simulateServo(1000, 30, DEFAULT_SERVO_CONFIG, 1)
    expect(snapshots).toHaveLength(30)
  })
})
