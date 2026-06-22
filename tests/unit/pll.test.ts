import { describe, it, expect } from 'vitest'
import { bodePlotData, loopBandwidthHz, phaseMarginDeg, isStable } from '../../src/lib/pll'

const stableParams = { kp: 0.7, ki: 0.3, syncIntervalSec: 1 }
const aggressiveParams = { kp: 50, ki: 40, syncIntervalSec: 1 }

describe('bodePlotData', () => {
  it('returns the requested number of data points', () => {
    const data = bodePlotData(stableParams, 100)
    expect(data).toHaveLength(100)
  })

  it('frequencies are strictly increasing', () => {
    const data = bodePlotData(stableParams)
    for (let i = 1; i < data.length; i++) {
      expect(data[i].freqHz).toBeGreaterThan(data[i - 1].freqHz)
    }
  })

  it('gain starts high at low frequencies (integrating plant)', () => {
    const data = bodePlotData(stableParams)
    expect(data[0].gainDb).toBeGreaterThan(20)
  })

  it('gain decreases at high frequencies', () => {
    const data = bodePlotData(stableParams)
    expect(data[data.length - 1].gainDb).toBeLessThan(data[0].gainDb)
  })
})

describe('phaseMarginDeg', () => {
  it('returns positive phase margin for stable gains', () => {
    expect(phaseMarginDeg(stableParams)).toBeGreaterThan(0)
  })

  it('returns phase margin above 45° for default gains (well-damped)', () => {
    // 45° PM is the practical stability threshold for control systems
    expect(phaseMarginDeg(stableParams)).toBeGreaterThan(45)
  })
})

describe('isStable', () => {
  it('returns true for default servo gains', () => {
    expect(isStable(stableParams)).toBe(true)
  })
})

describe('loopBandwidthHz', () => {
  it('returns a positive bandwidth for stable gains', () => {
    const bw = loopBandwidthHz(stableParams)
    expect(bw).toBeGreaterThan(0)
  })

  it('bandwidth is well below Nyquist frequency', () => {
    const nyquist = 0.5 / stableParams.syncIntervalSec
    const bw = loopBandwidthHz(stableParams)
    expect(bw).toBeLessThan(nyquist)
  })
})
