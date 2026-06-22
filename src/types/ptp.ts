export type Nanoseconds = bigint

export interface PTPTimestamps {
  t1: Nanoseconds // master sends Sync
  t2: Nanoseconds // slave receives Sync
  t3: Nanoseconds // slave sends Delay_Req
  t4: Nanoseconds // master receives Delay_Req
}

export interface ServoConfig {
  kp: number
  ki: number
  stepThresholdNs: number     // default 1_000_000 (1 ms)
  maxSlewRateNsPerSec: number // default 500
  maxIntegral: number
}

export interface ServoState {
  integral: number
  lastCorrectionNs: number
}

export type AdjustmentType = 'step' | 'slew' | 'none'

export interface ServoOutput {
  type: AdjustmentType
  correctionNs: number
  nextState: ServoState
}

export interface SimSnapshot {
  tickIndex: number
  elapsedSec: number
  trueOffsetNs: number
  measuredOffsetNs: number
  correctionNs: number
  cumulativeCorrectionNs: number
  adjustmentType: AdjustmentType
  pathDelayNs: number
}

export interface SimConfig {
  initialOffsetNs: number
  networkDelayNs: number
  jitterNs: number
  asymmetryNs: number
  syncIntervalSec: number
  ticks: number
  servoConfig: ServoConfig
  seed: number
  /** Constant frequency error of the slave's local oscillator (ppb = ns/s). */
  oscillatorPpb: number
  /** Oscillator instability: random-walk std-dev of the frequency per tick (ppb). */
  oscillatorWanderPpb: number
}

export interface PLLParams {
  kp: number
  ki: number
  syncIntervalSec: number
}

export interface BodePoint {
  freqHz: number
  gainDb: number
  phaseDeg: number
}

export interface ClockDataRecord {
  id: string
  clockClass: number
  clockAccuracy: number
  priority1: number
  priority2: number
  offsetScaledLogVariance: number
  stepsRemoved: number
  clockIdentity: string
}

export const DEFAULT_SERVO_CONFIG: ServoConfig = {
  kp: 0.7,
  ki: 0.3,
  stepThresholdNs: 1_000_000,
  // Real Linux adjtimex frequency-adjustment ceiling is ±500 ppm = ±500,000 ns/s.
  // This is what lets the servo discipline an ordinary (off-frequency) crystal.
  maxSlewRateNsPerSec: 500_000,
  maxIntegral: 2_000_000,
}

export const DEFAULT_SIM_CONFIG: SimConfig = {
  initialOffsetNs: 50_000,
  networkDelayNs: 500_000,
  jitterNs: 1_000,
  asymmetryNs: 0,
  syncIntervalSec: 1,
  ticks: 120,
  servoConfig: DEFAULT_SERVO_CONFIG,
  seed: 42,
  oscillatorPpb: 0,
  oscillatorWanderPpb: 0,
}
