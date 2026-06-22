import type { SimConfig, SimSnapshot } from '../types/ptp'
import { tickServo } from './servo'
import type { ServoState } from '../types/ptp'

/** Linear Congruential Generator — deterministic, seeded. */
export function createRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 0xffffffff
  }
}

/**
 * Full PTP session simulation with measurement noise and path asymmetry.
 *
 * At each sync interval:
 *   0. The slave's local oscillator drifts: a constant frequency error plus a
 *      random-walk instability make trueOffset grow on its own, independent of
 *      the network — this is the disturbance the servo must continuously reject.
 *   1. Master sends Sync → t1
 *   2. Slave receives at t2 = t1 + delay_forward + trueOffset
 *   3. Slave sends Delay_Req → t3
 *   4. Master receives at t4 = t3 + delay_reverse - trueOffset
 *   measuredOffset = ((t2-t1) - (t4-t3)) / 2
 *     = trueOffset + asymmetry/2 + jitter
 *
 * The servo then corrects trueOffset by the measured (noisy) value.
 */
export function runSimulation(config: SimConfig): SimSnapshot[] {
  const {
    initialOffsetNs, networkDelayNs, jitterNs,
    asymmetryNs, syncIntervalSec, ticks, servoConfig, seed,
    oscillatorPpb, oscillatorWanderPpb,
  } = config

  const rng = createRng(seed)
  const snapshots: SimSnapshot[] = []
  let state: ServoState = { integral: 0, lastCorrectionNs: 0 }
  let trueOffsetNs = initialOffsetNs
  let cumulativeCorrection = 0
  let oscFreqPpb = oscillatorPpb // current oscillator frequency error (ns/s)

  for (let i = 0; i < ticks; i++) {
    // Slave oscillator: random-walk the frequency (instability), then let the
    // constant + drifted frequency error accumulate phase over the interval.
    if (oscillatorWanderPpb > 0) {
      oscFreqPpb += oscillatorWanderPpb * ((rng() + rng()) - 1)
    }
    trueOffsetNs += oscFreqPpb * syncIntervalSec

    // The slave's true offset at this sync (post-drift, pre-correction) — this is
    // what the exchange measures and what we record for the offset trace.
    const offsetAtSyncNs = trueOffsetNs

    // Gaussian-ish noise: sum of two uniform samples (central limit theorem approx)
    const noise = jitterNs * ((rng() + rng()) - 1)
    const pathDelayNs = networkDelayNs + noise * 0.1

    // Asymmetry introduces a systematic offset error of asymmetryNs / 2
    const measuredOffsetNs = offsetAtSyncNs + asymmetryNs / 2 + noise

    const result = tickServo(measuredOffsetNs, state, servoConfig, syncIntervalSec)
    cumulativeCorrection += result.correctionNs
    trueOffsetNs -= result.correctionNs
    state = result.nextState

    snapshots.push({
      tickIndex: i,
      elapsedSec: i * syncIntervalSec,
      trueOffsetNs: offsetAtSyncNs,
      measuredOffsetNs,
      correctionNs: result.correctionNs,
      cumulativeCorrectionNs: cumulativeCorrection,
      adjustmentType: result.type,
      pathDelayNs,
    })
  }

  return snapshots
}
