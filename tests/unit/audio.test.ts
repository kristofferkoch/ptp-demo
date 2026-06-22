import { describe, it, expect } from 'vitest'
import {
  AUDIO_SAMPLE_RATE_HZ,
  sampleSlipPerSec,
  bufferSamplesForMs,
  secondsToBufferUnderrun,
} from '../../src/lib/audio'

describe('sampleSlipPerSec', () => {
  it('a 100% rate error (1e9 ppb) slips a full second of samples per second', () => {
    expect(sampleSlipPerSec(1e9)).toBe(AUDIO_SAMPLE_RATE_HZ)
  })

  it('1 ppm (1000 ppb) slips 0.048 samples/s at 48 kHz', () => {
    expect(sampleSlipPerSec(1000)).toBeCloseTo(0.048, 6)
  })

  it('zero rate error means no slip', () => {
    expect(sampleSlipPerSec(0)).toBe(0)
  })

  it('is linear and sign-preserving', () => {
    expect(sampleSlipPerSec(-2000)).toBeCloseTo(-2 * sampleSlipPerSec(1000), 9)
  })
})

describe('bufferSamplesForMs', () => {
  it('10 ms at 48 kHz is 480 samples', () => {
    expect(bufferSamplesForMs(10)).toBe(480)
  })
})

describe('secondsToBufferUnderrun', () => {
  it('480-sample buffer at 1 ppm drains in 10000 s', () => {
    expect(secondsToBufferUnderrun(1000, 480)).toBeCloseTo(10_000, 3)
  })

  it('is infinite when there is no rate error', () => {
    expect(secondsToBufferUnderrun(0, 480)).toBe(Infinity)
  })

  it('does not depend on the sign of the error', () => {
    expect(secondsToBufferUnderrun(-1000, 480)).toBeCloseTo(secondsToBufferUnderrun(1000, 480), 6)
  })
})
