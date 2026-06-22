import { describe, it, expect } from 'vitest'
import {
  ppbToAdjtimexFreq,
  adjtimexFreqToPpb,
  clampAdjtimexFreq,
  ADJTIMEX_MAX_FREQ,
  ADJTIMEX_MAX_PPB,
  ADJTIMEX_SCALE,
} from '../../src/lib/adjtimex'

describe('ppbToAdjtimexFreq', () => {
  it('converts 0 ppb to 0', () => {
    expect(ppbToAdjtimexFreq(0)).toBe(0)
  })

  it('converts known value: 1000 ppb → 65536 scaled-ppm units', () => {
    // 1000 ppb = 1 ppm; freq = 1 ppm * 65536 = 65536
    expect(ppbToAdjtimexFreq(1000)).toBe(Math.trunc(1000 * ADJTIMEX_SCALE))
    expect(ppbToAdjtimexFreq(1000)).toBe(65536)
  })

  it('is negative for negative ppb', () => {
    expect(ppbToAdjtimexFreq(-500)).toBeLessThan(0)
  })
})

describe('adjtimexFreqToPpb', () => {
  it('round-trips through ppbToAdjtimexFreq', () => {
    const ppb = 100
    const freq = ppbToAdjtimexFreq(ppb)
    const back = adjtimexFreqToPpb(freq)
    // Truncation means we may lose <1 ppb precision
    expect(Math.abs(back - ppb)).toBeLessThan(1)
  })

  it('round-trips for negative values', () => {
    const ppb = -250
    const back = adjtimexFreqToPpb(ppbToAdjtimexFreq(ppb))
    expect(Math.abs(back - ppb)).toBeLessThan(1)
  })
})

describe('clampAdjtimexFreq', () => {
  it('does not clamp within range', () => {
    expect(clampAdjtimexFreq(1000)).toBe(1000)
    expect(clampAdjtimexFreq(-1000)).toBe(-1000)
  })

  it('clamps to max', () => {
    expect(clampAdjtimexFreq(ADJTIMEX_MAX_FREQ + 1)).toBe(ADJTIMEX_MAX_FREQ)
    expect(clampAdjtimexFreq(-ADJTIMEX_MAX_FREQ - 1)).toBe(-ADJTIMEX_MAX_FREQ)
  })

  it('ADJTIMEX_MAX_PPB is 500 000 ppb (±500 ppm, Linux kernel MAXFREQ)', () => {
    expect(ADJTIMEX_MAX_PPB).toBe(500_000)
  })

  it('ADJTIMEX_MAX_FREQ is ~32 768 000 scaled-ppm units', () => {
    // 500 000 ppb × 65.536 = 32 768 000
    expect(ADJTIMEX_MAX_FREQ).toBe(Math.trunc(500_000 * ADJTIMEX_SCALE))
    expect(ADJTIMEX_MAX_FREQ).toBeGreaterThan(30_000_000)
  })
})
