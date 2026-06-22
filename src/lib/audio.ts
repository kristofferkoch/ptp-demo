/**
 * Audio-sync helpers.
 *
 * In an audio application the slave soundcard must consume/produce samples at
 * exactly the nominal rate (e.g. 48 kHz). What hurts is not the absolute time
 * offset but a residual *frequency (rate) error*: a slave clock running a little
 * fast or slow drifts by a fixed number of samples per second and eventually
 * over- or under-runs the ring buffer, causing an audible dropout. These
 * functions translate a rate error (ppb) into sample-domain terms.
 */

export const AUDIO_SAMPLE_RATE_HZ = 48_000

/** Samples per second the slave gains/loses for a given rate error (ppb). */
export function sampleSlipPerSec(rateErrorPpb: number, sampleRateHz = AUDIO_SAMPLE_RATE_HZ): number {
  return (sampleRateHz * rateErrorPpb) / 1e9
}

/** Ring-buffer depth in samples for a buffer of `ms` milliseconds. */
export function bufferSamplesForMs(ms: number, sampleRateHz = AUDIO_SAMPLE_RATE_HZ): number {
  return (ms / 1000) * sampleRateHz
}

/**
 * Seconds until a sustained rate error drains/overflows a ring buffer of
 * `bufferSamples`. Returns Infinity when there is no drift.
 */
export function secondsToBufferUnderrun(
  rateErrorPpb: number,
  bufferSamples: number,
  sampleRateHz = AUDIO_SAMPLE_RATE_HZ,
): number {
  const slip = Math.abs(sampleSlipPerSec(rateErrorPpb, sampleRateHz))
  return slip > 0 ? bufferSamples / slip : Infinity
}
