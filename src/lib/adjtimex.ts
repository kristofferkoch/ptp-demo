/**
 * Linux adjtimex / clock_adjtime unit conversions.
 *
 * The kernel `freq` field uses units of 2^-16 ppm (scaled-ppm):
 *   1 unit of freq = 1/65536 ppm
 *   freq = ppm × 65536 = ppb × 65536/1000 = ppb × 65.536
 *
 * Linux kernel MAXFREQ = 500 ppm = 500 000 ppb
 *   → freq field max = 500 000 × 65.536 = 32 768 000
 */

export const ADJTIMEX_SCALE = 65536 / 1000 // ppb → scaled-ppm: 65.536

/** Convert ppb to adjtimex freq field value (truncated to integer). */
export function ppbToAdjtimexFreq(ppb: number): number {
  return Math.trunc(ppb * ADJTIMEX_SCALE)
}

/** Convert adjtimex freq field value to ppb. */
export function adjtimexFreqToPpb(freq: number): number {
  return freq / ADJTIMEX_SCALE
}

/** Linux kernel MAXFREQ: ±500 ppm = ±500 000 ppb. */
export const ADJTIMEX_MAX_PPB = 500_000
/** Corresponding freq field value: 500 000 ppb × 65.536 = 32 768 000. */
export const ADJTIMEX_MAX_FREQ = Math.trunc(ADJTIMEX_MAX_PPB * ADJTIMEX_SCALE) // 32 768 000

export function clampAdjtimexFreq(freq: number): number {
  return Math.max(-ADJTIMEX_MAX_FREQ, Math.min(ADJTIMEX_MAX_FREQ, freq))
}
