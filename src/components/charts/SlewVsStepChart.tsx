import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import { tickServo } from '../../lib/servo'
import { createRng } from '../../lib/simulation'
import { settleIndex, chooseSegments, layoutSegments, type Segment } from '../../lib/timeaxis'
import type { ServoConfig, ServoState } from '../../types/ptp'

const CAP_TICKS = 600
const MAX_SINGLE_SEC = 200
const HEAD_SEC = 40
const TAIL_SEC = 60
const SEED = 7

interface DataPoint {
  t: number
  slew: number
  step: number
  servo: number // realistic closed-loop PI servo (steps then slews, then holds)
}

function generateData(
  initialOffset: number,
  slewRate: number,
  stepThreshold: number,
  oscillatorPpb: number,
  oscillatorWanderPpb: number,
  ticks: number,
  dt: number,
): { data: DataPoint[]; willStep: boolean; settleIdx: number } {
  const rng = createRng(SEED)
  const willStep = Math.abs(initialOffset) > stepThreshold
  const servoConfig: ServoConfig = {
    kp: 0.7, ki: 0.3, stepThresholdNs: stepThreshold,
    maxSlewRateNsPerSec: slewRate, maxIntegral: 2_000_000_000,
  }

  let stepV = initialOffset
  let slewV = initialOffset
  let servoV = initialOffset
  let servoState: ServoState = { integral: 0, lastCorrectionNs: 0 }
  let oscFreqPpb = oscillatorPpb

  const data: DataPoint[] = []
  const toZero = (v: number, rate: number) => v - Math.sign(v) * Math.min(Math.abs(v), rate * dt)

  for (let i = 0; i <= ticks; i++) {
    data.push({ t: i * dt, step: stepV, slew: slewV, servo: servoV })

    // Slave oscillator drifts every interval — the disturbance each strategy faces.
    if (oscillatorWanderPpb > 0) oscFreqPpb += oscillatorWanderPpb * ((rng() + rng()) - 1)
    const drift = oscFreqPpb * dt

    // Step: correct once at t0, then open-loop — drifts away with the oscillator.
    if (i === 0) stepV = 0
    stepV += drift

    // Slew: continuous rate-limited correction toward zero, plus drift.
    slewV = toZero(slewV + drift, slewRate)

    // Servo: closed-loop PI (steps if beyond threshold, else slews) holds lock.
    servoV += drift
    const out = tickServo(servoV, servoState, servoConfig, dt)
    servoV -= out.correctionNs
    servoState = out.nextState
  }

  const settleIdx = settleIndex(data.map(d => d.servo), Math.max(1000, Math.abs(oscillatorPpb) * dt))
  return { data, willStep, settleIdx }
}

function fmtNs(v: number): string {
  const a = Math.abs(v)
  if (a >= 1000) return `${(v / 1000).toFixed(a >= 100_000 ? 0 : 1)}µs`
  return `${v.toFixed(0)}ns`
}

interface Props {
  initialOffsetNs?: number
  slewRateNsPerSec?: number
  stepThresholdNs?: number
  oscillatorPpb?: number
  oscillatorWanderPpb?: number
}

export function SlewVsStepChart({
  initialOffsetNs = 50_000,
  slewRateNsPerSec = 500_000,
  stepThresholdNs = 125_000,
  oscillatorPpb = 0,
  oscillatorWanderPpb = 0,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current) return

    const dt = 1
    const { data: fullData, willStep, settleIdx } = generateData(
      initialOffsetNs, slewRateNsPerSec, stepThresholdNs, oscillatorPpb, oscillatorWanderPpb, CAP_TICKS, dt)

    // Trim the view to convergence and choose 1–2 time segments.
    const margin0 = Math.ceil(fullData.length * 0.05) + 5
    const endIdx = Math.min(settleIdx + margin0, fullData.length - 1)
    const data = fullData.slice(0, endIdx + 1)
    const endSec = data[data.length - 1].t
    const segs: Segment[] = chooseSegments(endSec, MAX_SINGLE_SEC, HEAD_SEC, TAIL_SEC)

    const W = svgRef.current.clientWidth || 500
    const H = 240
    const margin = { top: 20, right: 20, bottom: 40, left: 70 }
    const innerW = W - margin.left - margin.right
    const innerH = H - margin.top - margin.bottom

    const { ranges, xPix, inSegment } = layoutSegments(segs, innerW, 26)

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()
    svg.attr('viewBox', `0 0 ${W} ${H}`)
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    // Symmetric y-domain covering every trace + the ± threshold band. A
    // symmetric-log scale shows the approach to lock across orders of magnitude
    // while still handling zero and negative offsets (linear within ±1 µs).
    const maxData = Math.max(...data.flatMap(d => [Math.abs(d.step), Math.abs(d.slew), Math.abs(d.servo)]))
    const maxAbs = Math.max(maxData, stepThresholdNs, 1) * 1.12
    const yScale = d3.scaleSymlog().domain([-maxAbs, maxAbs]).range([innerH, 0]).constant(1000)

    // Decade tick values (±1 µs, ±10 µs, …) plus zero.
    const decades: number[] = []
    for (let v = 1000; v <= maxAbs; v *= 10) decades.push(v)
    const yTicks = [0, ...decades, ...decades.map(d => -d)]

    // Grid
    g.append('g')
      .call(d3.axisLeft(yScale).tickValues(yTicks).tickSize(-innerW).tickFormat(() => ''))
      .call(sel => sel.select('.domain').remove())
      .call(sel => sel.selectAll('line').attr('stroke', '#1F2937').attr('stroke-dasharray', '3,3'))
    // Labeled y axis
    g.append('g')
      .call(d3.axisLeft(yScale).tickValues(yTicks).tickFormat(d => fmtNs(Number(d))))
      .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })

    // Slew zone band + threshold lines
    g.append('rect')
      .attr('x', 0).attr('y', yScale(stepThresholdNs))
      .attr('width', innerW).attr('height', yScale(-stepThresholdNs) - yScale(stepThresholdNs))
      .attr('fill', '#10B981').attr('opacity', 0.06)
    for (const thr of [stepThresholdNs, -stepThresholdNs]) {
      g.append('line').attr('x1', 0).attr('y1', yScale(thr)).attr('x2', innerW).attr('y2', yScale(thr))
        .attr('stroke', '#6B7280').attr('stroke-width', 1).attr('stroke-dasharray', '4,3').attr('opacity', 0.7)
    }
    g.append('text').attr('x', 4).attr('y', yScale(stepThresholdNs) - 4)
      .attr('text-anchor', 'start').attr('fill', '#9CA3AF').attr('font-size', '9.5')
      .text(`± step threshold (${fmtNs(stepThresholdNs)})`)

    // Zero line
    g.append('line').attr('x1', 0).attr('y1', yScale(0)).attr('x2', innerW).attr('y2', yScale(0))
      .attr('stroke', '#4B5563').attr('stroke-width', 1)

    // Per-segment x axes + break markers
    ranges.forEach(r => {
      const xs = d3.scaleLinear().domain([r.startSec, r.endSec]).range([r.x0, r.x1])
      g.append('g').attr('transform', `translate(0,${innerH})`)
        .call(d3.axisBottom(xs).ticks(3).tickFormat(d => `${d}s`))
        .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '11') })
    })
    for (let i = 0; i < ranges.length - 1; i++) {
      const cx = (ranges[i].x1 + ranges[i + 1].x0) / 2
      for (const x of [cx - 3, cx + 3]) {
        g.append('line').attr('x1', x - 3).attr('y1', innerH + 4).attr('x2', x + 3).attr('y2', innerH - 4)
          .attr('stroke', '#6B7280').attr('stroke-width', 1)
      }
    }

    // Labels
    g.append('text').attr('x', innerW / 2).attr('y', innerH + 34).attr('text-anchor', 'middle')
      .attr('fill', '#6B7280').attr('font-size', '11').text('Time (seconds after sync)')
    g.append('text').attr('transform', 'rotate(-90)').attr('x', -innerH / 2).attr('y', -56)
      .attr('text-anchor', 'middle').attr('fill', '#6B7280').attr('font-size', '11').text('Clock offset — log scale')

    const def = (d: DataPoint) => inSegment(d.t)
    const lineSlew = d3.line<DataPoint>().defined(def).x(d => xPix(d.t)).y(d => yScale(d.slew)).curve(d3.curveMonotoneX)
    const lineStep = d3.line<DataPoint>().defined(def).x(d => xPix(d.t)).y(d => yScale(d.step))
    const lineServo = d3.line<DataPoint>().defined(def).x(d => xPix(d.t)).y(d => yScale(d.servo)).curve(d3.curveMonotoneX)

    const area = d3.area<DataPoint>().defined(def)
      .x(d => xPix(d.t)).y0(d => yScale(d.step)).y1(d => yScale(d.slew)).curve(d3.curveMonotoneX)
    g.append('path').datum(data).attr('d', area).attr('fill', '#8B5CF6').attr('opacity', 0.1)

    // Servo highlight underneath
    g.append('path').datum(data).attr('d', lineServo).attr('fill', 'none')
      .attr('stroke', '#3B82F6').attr('stroke-width', 6).attr('opacity', 0.25).attr('stroke-linecap', 'round')

    g.append('path').datum(data).attr('d', lineStep).attr('fill', 'none')
      .attr('stroke', '#EF4444').attr('stroke-width', 2).attr('stroke-dasharray', '6,3')
    g.append('path').datum(data).attr('d', lineSlew).attr('fill', 'none')
      .attr('stroke', '#10B981').attr('stroke-width', 2)

    // Legend
    const legend = g.append('g').attr('transform', `translate(${innerW - 120}, 5)`)
    legend.append('line').attr('x1', 0).attr('y1', 6).attr('x2', 20).attr('y2', 6).attr('stroke', '#EF4444').attr('stroke-width', 2).attr('stroke-dasharray', '6,3')
    legend.append('text').attr('x', 26).attr('y', 10).attr('fill', '#EF4444').attr('font-size', '11').text('Step (once)')
    legend.append('line').attr('x1', 0).attr('y1', 22).attr('x2', 20).attr('y2', 22).attr('stroke', '#10B981').attr('stroke-width', 2)
    legend.append('text').attr('x', 26).attr('y', 26).attr('fill', '#10B981').attr('font-size', '11').text('Slew')
    legend.append('line').attr('x1', 0).attr('y1', 38).attr('x2', 20).attr('y2', 38).attr('stroke', '#3B82F6').attr('stroke-width', 6).attr('opacity', 0.4)
    legend.append('text').attr('x', 26).attr('y', 42).attr('fill', '#60A5FA').attr('font-size', '11')
      .text(willStep ? 'Servo (step→hold)' : 'Servo (slew→hold)')

  }, [initialOffsetNs, slewRateNsPerSec, stepThresholdNs, oscillatorPpb, oscillatorWanderPpb])

  return <svg ref={svgRef} className="w-full" style={{ height: 240 }} />
}
