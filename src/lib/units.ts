/**
 * Fractional-error units: percent, ppm, ppb.
 *
 * A clock's frequency error is a dimensionless fraction. Because the numbers
 * are tiny they are quoted as parts-per-million (ppm) or parts-per-billion
 * (ppb) — but those are not universal intuitions. The most tangible framing is
 * "how far does this drift over a day or a year": a 1 ppb error is about 32 ms
 * per year, while a cheap 100 ppm crystal is off by nearly an hour per year.
 *
 * Ladder: 1% = 10,000 ppm = 10,000,000 ppb (each step is ×1000).
 */

export const SECONDS_PER_DAY = 86_400
export const SECONDS_PER_YEAR = 31_557_600 // 365.25 days

export function ppbToFraction(ppb: number): number {
  return ppb / 1e9
}

export function ppbToPpm(ppb: number): number {
  return ppb / 1_000
}

export function ppbToPercent(ppb: number): number {
  return ppb / 1e7
}

/** Drift (seconds) accumulated over one day for a rate error in ppb. */
export function driftSecondsPerDay(ppb: number): number {
  return ppbToFraction(ppb) * SECONDS_PER_DAY
}

/** Drift (seconds) accumulated over one year for a rate error in ppb. */
export function driftSecondsPerYear(ppb: number): number {
  return ppbToFraction(ppb) * SECONDS_PER_YEAR
}

/**
 * Symmetric-log slider mapping: a linear DOM range slider whose position maps
 * to a value that is linear within ±`constant` and logarithmic beyond — so a
 * wide ± range still has fine resolution near zero. `pos` runs over ±`posMax`.
 */
export function symlogToValue(pos: number, posMax: number, maxAbs: number, constant: number): number {
  const tMax = Math.log1p(maxAbs / constant)
  const t = (pos / posMax) * tMax
  return Math.sign(t) * constant * Math.expm1(Math.abs(t))
}

export function valueToSymlogPos(value: number, posMax: number, maxAbs: number, constant: number): number {
  const tMax = Math.log1p(maxAbs / constant)
  return (posMax * Math.sign(value) * Math.log1p(Math.abs(value) / constant)) / tMax
}

/** Format a duration in seconds with an adaptive unit (ns … years). */
export function formatDuration(sec: number): string {
  const a = Math.abs(sec)
  if (a === 0) return '0'
  if (a < 1e-6) return `${(sec * 1e9).toFixed(0)} ns`
  if (a < 1e-3) return `${(sec * 1e6).toFixed(0)} µs`
  if (a < 1) return `${(sec * 1e3).toFixed(a < 0.01 ? 1 : 0)} ms`
  if (a < 60) return `${sec.toFixed(1)} s`
  if (a < 3600) return `${(sec / 60).toFixed(1)} min`
  if (a < SECONDS_PER_DAY) return `${(sec / 3600).toFixed(1)} h`
  if (a < SECONDS_PER_YEAR) return `${(sec / SECONDS_PER_DAY).toFixed(1)} days`
  return `${(sec / SECONDS_PER_YEAR).toFixed(2)} years`
}
