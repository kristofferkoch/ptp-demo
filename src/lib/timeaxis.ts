/**
 * Helpers for an adaptive / broken time axis.
 *
 * A fixed time window often hides convergence: a large offset slewing at a
 * bounded rate can take far longer than the window to settle. These helpers
 * (1) find when a trace has settled, and (2) pick one or two time segments to
 * show — the initial transient and, when convergence is far away, a separate
 * window around it — so both are visible at high resolution with a break drawn
 * between them.
 */

export interface Segment {
  startSec: number
  endSec: number
}

export interface SegRange extends Segment {
  x0: number
  x1: number
}

/** Last index whose |value| exceeds the band; the trace is settled after it. */
export function settleIndex(valuesNs: number[], bandNs: number): number {
  let idx = 0
  for (let i = 0; i < valuesNs.length; i++) {
    if (Math.abs(valuesNs[i]) > bandNs) idx = i
  }
  return idx
}

/**
 * Choose the time segments to display. One segment when the whole thing fits;
 * otherwise a head window (the transient) and a tail window (around `endSec`).
 */
export function chooseSegments(
  endSec: number,
  maxSingleSec: number,
  headSec: number,
  tailSec: number,
): Segment[] {
  if (endSec <= maxSingleSec || endSec <= headSec + tailSec) {
    return [{ startSec: 0, endSec }]
  }
  return [
    { startSec: 0, endSec: headSec },
    { startSec: endSec - tailSec, endSec },
  ]
}

/**
 * Lay segments out across `innerW` pixels (each sized to its duration, with
 * `gapPx` between) and return a time→pixel mapping plus a membership test.
 * Times falling in a gap map to NaN and report `inSegment` false.
 */
export function layoutSegments(segments: Segment[], innerW: number, gapPx: number) {
  const totalDur = segments.reduce((a, s) => a + (s.endSec - s.startSec), 0) || 1
  const usableW = innerW - gapPx * (segments.length - 1)
  const ranges: SegRange[] = []
  let cursor = 0
  for (const s of segments) {
    const w = usableW * (s.endSec - s.startSec) / totalDur
    ranges.push({ ...s, x0: cursor, x1: cursor + w })
    cursor += w + gapPx
  }
  const xPix = (t: number): number => {
    for (const r of ranges) {
      if (t >= r.startSec && t <= r.endSec) {
        return r.x0 + (r.x1 - r.x0) * (t - r.startSec) / ((r.endSec - r.startSec) || 1)
      }
    }
    return NaN
  }
  const inSegment = (t: number): boolean => ranges.some(r => t >= r.startSec && t <= r.endSec)
  return { ranges, xPix, inSegment }
}
