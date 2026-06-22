import type { ServoConfig, ServoOutput, ServoState, SimSnapshot } from '../types/ptp'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Single tick of the PTP clock servo.
 *
 * Implements a PI controller that outputs a clock correction.
 * Decision logic:
 *   |offset| > stepThresholdNs  →  step (instantaneous correction)
 *   otherwise                    →  slew (frequency-rate correction, rate-limited)
 */
export function tickServo(
  offsetNs: number,
  state: ServoState,
  config: ServoConfig,
  dtSec: number,
): ServoOutput {
  const { kp, ki, stepThresholdNs, maxSlewRateNsPerSec, maxIntegral } = config

  if (Math.abs(offsetNs) > stepThresholdNs) {
    // Step: apply full correction immediately, reset integrator
    return {
      type: 'step',
      correctionNs: offsetNs,
      nextState: { integral: 0, lastCorrectionNs: offsetNs },
    }
  }

  // PI update — compute raw correction using current integral
  const maxCorrection = maxSlewRateNsPerSec * dtSec
  const rawCorrection = kp * offsetNs + ki * state.integral

  // Conditional integration anti-windup:
  //   Only freeze the integrator when the actuator IS saturated AND the error
  //   is in the same direction as saturation (i.e., integrating would worsen it).
  //   This allows the integral to wind DOWN during overshoot recovery, which
  //   pure "freeze-when-saturated" prevents.
  const upperSat = rawCorrection > maxCorrection
  const lowerSat = rawCorrection < -maxCorrection
  const windingWorse = (upperSat && offsetNs > 0) || (lowerSat && offsetNs < 0)

  const newIntegral = windingWorse
    ? state.integral
    : clamp(state.integral + offsetNs * dtSec, -maxIntegral, maxIntegral)

  const correctionNs = clamp(kp * offsetNs + ki * newIntegral, -maxCorrection, maxCorrection)

  const type = Math.abs(correctionNs) < 0.001 ? 'none' : 'slew'

  return {
    type,
    correctionNs,
    nextState: { integral: newIntegral, lastCorrectionNs: correctionNs },
  }
}

/**
 * Simulate N servo ticks starting from `initialOffsetNs`.
 * Returns one snapshot per tick. No noise — use runSimulation() for that.
 */
export function simulateServo(
  initialOffsetNs: number,
  ticks: number,
  config: ServoConfig,
  syncIntervalSec = 1,
): SimSnapshot[] {
  const snapshots: SimSnapshot[] = []
  let state: ServoState = { integral: 0, lastCorrectionNs: 0 }
  let trueOffsetNs = initialOffsetNs
  let cumulativeCorrection = 0

  for (let i = 0; i < ticks; i++) {
    const result = tickServo(trueOffsetNs, state, config, syncIntervalSec)
    cumulativeCorrection += result.correctionNs
    trueOffsetNs -= result.correctionNs
    state = result.nextState

    snapshots.push({
      tickIndex: i,
      elapsedSec: i * syncIntervalSec,
      trueOffsetNs,
      measuredOffsetNs: trueOffsetNs,
      correctionNs: result.correctionNs,
      cumulativeCorrectionNs: cumulativeCorrection,
      adjustmentType: result.type,
      pathDelayNs: 0,
    })
  }

  return snapshots
}
