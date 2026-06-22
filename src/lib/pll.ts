import type { BodePoint, PLLParams } from '../types/ptp'

/**
 * The PTP servo is a discrete-time Type-I PLL.
 *
 * Open-loop transfer function (bilinear-transformed PI → s-domain approx):
 *   C(s) = Kp + Ki/s   (PI controller)
 *   P(s) = 1/s         (integrating plant: phase = integral of frequency)
 *   L(s) = C(s) * P(s) = (Kp*s + Ki) / s²
 *
 * For the discrete case we use the Z-domain with T = syncIntervalSec:
 *   C(z) = Kp + Ki*T/(1-z^{-1})
 *   P(z) = T/(1-z^{-1})
 *
 * Bode data is computed by evaluating on the unit circle: z = e^{j*ω*T}
 */
export function bodePlotData(params: PLLParams, points = 200): BodePoint[] {
  const { kp, ki, syncIntervalSec: T } = params
  const result: BodePoint[] = []
  const fMax = 0.5 / T // Nyquist
  const fMin = fMax / 1e4

  for (let i = 0; i < points; i++) {
    // Log-spaced frequencies
    const f = fMin * Math.pow(fMax / fMin, i / (points - 1))
    const omega = 2 * Math.PI * f
    const z = { re: Math.cos(omega * T), im: Math.sin(omega * T) }

    // 1 - z^{-1} = 1 - (cos - j*sin) = (1 - cos) + j*sin
    const denomRe = 1 - z.re
    const denomIm = z.im
    const denomMag2 = denomRe * denomRe + denomIm * denomIm

    // C(z) = Kp + Ki*T / (1 - z^{-1})
    // Ki*T / (denom) = Ki*T * conj(denom) / |denom|²
    const cRe = kp + (ki * T * denomRe) / denomMag2
    const cIm = -(ki * T * denomIm) / denomMag2

    // P(z) = T / (1 - z^{-1})
    const pRe = (T * denomRe) / denomMag2
    const pIm = -(T * denomIm) / denomMag2

    // L(z) = C(z) * P(z)
    const lRe = cRe * pRe - cIm * pIm
    const lIm = cRe * pIm + cIm * pRe

    const gainDb = 20 * Math.log10(Math.sqrt(lRe * lRe + lIm * lIm))
    const phaseDeg = (Math.atan2(lIm, lRe) * 180) / Math.PI

    result.push({ freqHz: f, gainDb, phaseDeg })
  }

  return result
}

/** Frequency at which open-loop gain = 0 dB (gain crossover). */
export function loopBandwidthHz(params: PLLParams): number {
  const data = bodePlotData(params, 1000)
  for (let i = 1; i < data.length; i++) {
    if (data[i - 1].gainDb >= 0 && data[i].gainDb < 0) {
      // Linear interpolate
      const t = -data[i - 1].gainDb / (data[i].gainDb - data[i - 1].gainDb)
      return data[i - 1].freqHz + t * (data[i].freqHz - data[i - 1].freqHz)
    }
  }
  return 0
}

/** Phase margin: 180° + phase at gain crossover frequency. */
export function phaseMarginDeg(params: PLLParams): number {
  const data = bodePlotData(params, 1000)
  for (let i = 1; i < data.length; i++) {
    if (data[i - 1].gainDb >= 0 && data[i].gainDb < 0) {
      const t = -data[i - 1].gainDb / (data[i].gainDb - data[i - 1].gainDb)
      const phase = data[i - 1].phaseDeg + t * (data[i].phaseDeg - data[i - 1].phaseDeg)
      return 180 + phase
    }
  }
  // Gain never crosses 0 dB → always stable
  return 180
}

/** System is stable if phase margin > 0°. */
export function isStable(params: PLLParams): boolean {
  return phaseMarginDeg(params) > 0
}
