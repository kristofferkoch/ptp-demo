import type { ClockDataRecord } from '../types/ptp'

/**
 * Best Master Clock Algorithm (BMCA) — IEEE 1588-2019 §9.3.4.
 *
 * Comparison order (first discriminator that differs wins):
 *   1. priority1 (lower is better)
 *   2. clockClass (lower is better)
 *   3. clockAccuracy (lower is better)
 *   4. offsetScaledLogVariance (lower is better)
 *   5. priority2 (lower is better)
 *   6. clockIdentity (lexicographic — lower is better)
 */
export function compareClock(a: ClockDataRecord, b: ClockDataRecord): number {
  if (a.priority1 !== b.priority1) return a.priority1 - b.priority1
  if (a.clockClass !== b.clockClass) return a.clockClass - b.clockClass
  if (a.clockAccuracy !== b.clockAccuracy) return a.clockAccuracy - b.clockAccuracy
  if (a.offsetScaledLogVariance !== b.offsetScaledLogVariance)
    return a.offsetScaledLogVariance - b.offsetScaledLogVariance
  if (a.priority2 !== b.priority2) return a.priority2 - b.priority2
  return a.clockIdentity < b.clockIdentity ? -1 : a.clockIdentity > b.clockIdentity ? 1 : 0
}

/** Select the best master from a list of announce-message data records. */
export function selectBestMaster(clocks: ClockDataRecord[]): ClockDataRecord | null {
  if (clocks.length === 0) return null
  return clocks.slice().sort(compareClock)[0]
}

/** Run a full BMCA tournament and return ranked list (best first). */
export function rankClocks(clocks: ClockDataRecord[]): ClockDataRecord[] {
  return clocks.slice().sort(compareClock)
}
