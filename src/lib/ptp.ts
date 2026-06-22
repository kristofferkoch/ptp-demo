import type { Nanoseconds, PTPTimestamps } from '../types/ptp'

/**
 * Offset from master (OFM).
 *
 * Derivation:
 *   t2 = t1 + delay + OFM        (Sync: master→slave, slave is ahead by OFM)
 *   t4 = t3 + delay - OFM        (Delay_Req: slave→master)
 *   OFM = ((t2−t1) − (t4−t3)) / 2
 *
 * Positive OFM → slave clock is ahead of master.
 * Uses bigint throughout to avoid floating-point loss at nanosecond scale.
 */
export function computeOffsetFromMaster(ts: PTPTimestamps): Nanoseconds {
  return ((ts.t2 - ts.t1) - (ts.t4 - ts.t3)) / 2n
}

/**
 * Mean path delay (MPD) — average one-way propagation time.
 *   MPD = ((t2−t1) + (t4−t3)) / 2
 */
export function computeMeanPathDelay(ts: PTPTimestamps): Nanoseconds {
  return ((ts.t2 - ts.t1) + (ts.t4 - ts.t3)) / 2n
}

/**
 * Residual offset error caused by path delay asymmetry.
 *
 * If the forward path (master→slave) is longer than the reverse path by
 * `asymmetryNs`, the OFM calculation introduces a systematic error of
 * asymmetryNs / 2. This is the fundamental accuracy limit of PTP without
 * explicit asymmetry correction.
 */
export function asymmetryError(asymmetryNs: Nanoseconds): Nanoseconds {
  return asymmetryNs / 2n
}

/**
 * Compute OFM and MPD from raw timestamps, validating that the result is
 * physically plausible (delay must be positive).
 */
export function computePTPResult(ts: PTPTimestamps): {
  offsetNs: Nanoseconds
  meanPathDelayNs: Nanoseconds
  valid: boolean
} {
  const offsetNs = computeOffsetFromMaster(ts)
  const meanPathDelayNs = computeMeanPathDelay(ts)
  return {
    offsetNs,
    meanPathDelayNs,
    valid: meanPathDelayNs > 0n,
  }
}

/** Format nanoseconds as a human-readable string (ns / µs / ms / s). */
export function formatNs(ns: number | bigint): string {
  const n = typeof ns === 'bigint' ? Number(ns) : ns
  const abs = Math.abs(n)
  if (abs < 1_000) return `${n.toFixed(0)} ns`
  if (abs < 1_000_000) return `${(n / 1_000).toFixed(2)} µs`
  if (abs < 1_000_000_000) return `${(n / 1_000_000).toFixed(3)} ms`
  return `${(n / 1_000_000_000).toFixed(6)} s`
}

/** Format nanoseconds as ppb (parts per billion) frequency offset. */
export function nsToPpb(ns: number, intervalSec: number): number {
  return (ns / intervalSec) // ns/s = ppb
}
