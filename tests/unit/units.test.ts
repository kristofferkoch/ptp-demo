import { describe, it, expect } from 'vitest'
import {
  ppbToPpm, ppbToPercent, driftSecondsPerDay, driftSecondsPerYear,
  SECONDS_PER_YEAR, formatDuration,
} from '../../src/lib/units'

describe('unit conversions', () => {
  it('1000 ppb == 1 ppm', () => {
    expect(ppbToPpm(1000)).toBe(1)
  })
  it('10,000,000 ppb == 1 percent', () => {
    expect(ppbToPercent(1e7)).toBe(1)
  })
})

describe('drift', () => {
  it('a 100% error (1e9 ppb) drifts a full year per year', () => {
    expect(driftSecondsPerYear(1e9)).toBeCloseTo(SECONDS_PER_YEAR, 6)
  })
  it('1 ppm drifts ~31.6 s/year', () => {
    expect(driftSecondsPerYear(1000)).toBeCloseTo(31.5576, 3)
  })
  it('1 ppb drifts ~86.4 µs/day', () => {
    expect(driftSecondsPerDay(1)).toBeCloseTo(8.64e-5, 9)
  })
})

describe('formatDuration', () => {
  it('picks an adaptive unit', () => {
    expect(formatDuration(0)).toBe('0')
    expect(formatDuration(8.64e-5)).toBe('86 µs')
    expect(formatDuration(31.5576)).toBe('31.6 s')
    expect(formatDuration(SECONDS_PER_YEAR * 2)).toBe('2.00 years')
  })
})
