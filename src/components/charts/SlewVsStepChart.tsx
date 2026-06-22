import { useEffect, useRef } from 'react'
import * as d3 from 'd3'

interface DataPoint {
  t: number
  slew: number
  step: number
  servo: number // what a real daemon does given the step threshold
}

function generateData(
  initialOffset: number,
  slewRate: number,
  stepThreshold: number,
  ticks: number,
  dt = 1,
): { data: DataPoint[]; willStep: boolean } {
  const willStep = Math.abs(initialOffset) > stepThreshold
  const data: DataPoint[] = []
  let slew = initialOffset
  let step = initialOffset
  let servo = initialOffset

  // Slew toward zero from either direction, never overshooting.
  const towardZero = (v: number) => {
    const delta = slewRate * dt
    return v > 0 ? Math.max(0, v - delta) : Math.min(0, v + delta)
  }

  for (let i = 0; i <= ticks; i++) {
    data.push({ t: i * dt, slew, step, servo })
    if (i === 0) {
      step = 0
      if (willStep) servo = 0 // large offset → step instantly
    }
    slew = towardZero(slew)
    if (!willStep) servo = towardZero(servo) // small offset → slew
  }
  return { data, willStep }
}

function fmtNs(v: number): string {
  const a = Math.abs(v)
  if (a >= 1000) return `${v / 1000}µs`
  return `${v}ns`
}

interface Props {
  initialOffsetNs?: number
  slewRateNsPerSec?: number
  stepThresholdNs?: number
}

export function SlewVsStepChart({
  initialOffsetNs = 50_000,
  slewRateNsPerSec = 500,
  stepThresholdNs = 125_000,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current) return

    const ticks = 120
    const dt = 1
    const { data, willStep } = generateData(initialOffsetNs, slewRateNsPerSec, stepThresholdNs, ticks, dt)

    const W = svgRef.current.clientWidth || 500
    const H = 240
    const margin = { top: 20, right: 20, bottom: 40, left: 70 }
    const innerW = W - margin.left - margin.right
    const innerH = H - margin.top - margin.bottom

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()
    svg.attr('viewBox', `0 0 ${W} ${H}`)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    const xScale = d3.scaleLinear().domain([0, ticks]).range([0, innerW])
    // Symmetric domain so negative offsets and the ± threshold band are visible.
    const maxAbs = Math.max(Math.abs(initialOffsetNs), stepThresholdNs, 1) * 1.15
    const yScale = d3.scaleLinear().domain([-maxAbs, maxAbs]).range([innerH, 0])

    // Grid
    g.append('g')
      .call(d3.axisLeft(yScale).tickSize(-innerW).tickFormat(() => ''))
      .call(sel => sel.select('.domain').remove())
      .call(sel => sel.selectAll('line').attr('stroke', '#1F2937').attr('stroke-dasharray', '3,3'))

    // "Slew zone" band: |offset| <= threshold (here the servo slews instead of stepping)
    g.append('rect')
      .attr('x', 0).attr('y', yScale(stepThresholdNs))
      .attr('width', innerW).attr('height', yScale(-stepThresholdNs) - yScale(stepThresholdNs))
      .attr('fill', '#10B981').attr('opacity', 0.06)

    // Threshold lines
    for (const thr of [stepThresholdNs, -stepThresholdNs]) {
      g.append('line')
        .attr('x1', 0).attr('y1', yScale(thr)).attr('x2', innerW).attr('y2', yScale(thr))
        .attr('stroke', '#6B7280').attr('stroke-width', 1).attr('stroke-dasharray', '4,3').attr('opacity', 0.7)
    }
    g.append('text')
      .attr('x', innerW - 4).attr('y', yScale(stepThresholdNs) - 4)
      .attr('text-anchor', 'end').attr('fill', '#9CA3AF').attr('font-size', '9.5')
      .text(`± step threshold (${fmtNs(stepThresholdNs)})`)

    // Zero line
    g.append('line')
      .attr('x1', 0).attr('y1', yScale(0)).attr('x2', innerW).attr('y2', yScale(0))
      .attr('stroke', '#4B5563').attr('stroke-width', 1)

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d => `${d}s`))
      .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '11') })

    g.append('g')
      .call(d3.axisLeft(yScale).ticks(7).tickFormat(d => fmtNs(Number(d))))
      .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '11') })

    // Labels
    g.append('text').attr('x', innerW / 2).attr('y', innerH + 34).attr('text-anchor', 'middle')
      .attr('fill', '#6B7280').attr('font-size', '11').text('Time (seconds after sync)')
    g.append('text').attr('transform', 'rotate(-90)').attr('x', -innerH / 2).attr('y', -56)
      .attr('text-anchor', 'middle').attr('fill', '#6B7280').attr('font-size', '11').text('Clock offset (ns)')

    const lineSlew = d3.line<DataPoint>().x(d => xScale(d.t)).y(d => yScale(d.slew)).curve(d3.curveMonotoneX)
    const lineStep = d3.line<DataPoint>().x(d => xScale(d.t)).y(d => yScale(d.step))
    const lineServo = d3.line<DataPoint>().x(d => xScale(d.t)).y(d => yScale(d.servo)).curve(d3.curveMonotoneX)

    // Difference area between step and slew
    const area = d3.area<DataPoint>()
      .x(d => xScale(d.t))
      .y0(d => yScale(d.step))
      .y1(d => yScale(d.slew))
      .curve(d3.curveMonotoneX)
    g.append('path').datum(data).attr('d', area).attr('fill', '#8B5CF6').attr('opacity', 0.1)

    // Servo (what the daemon actually does) — thick highlight underneath
    g.append('path').datum(data).attr('d', lineServo).attr('fill', 'none')
      .attr('stroke', '#3B82F6').attr('stroke-width', 6).attr('opacity', 0.25).attr('stroke-linecap', 'round')

    g.append('path').datum(data).attr('d', lineStep).attr('fill', 'none')
      .attr('stroke', '#EF4444').attr('stroke-width', 2).attr('stroke-dasharray', '6,3')
    g.append('path').datum(data).attr('d', lineSlew).attr('fill', 'none')
      .attr('stroke', '#10B981').attr('stroke-width', 2)

    // Legend
    const legend = g.append('g').attr('transform', `translate(${innerW - 120}, 5)`)
    legend.append('line').attr('x1', 0).attr('y1', 6).attr('x2', 20).attr('y2', 6).attr('stroke', '#EF4444').attr('stroke-width', 2).attr('stroke-dasharray', '6,3')
    legend.append('text').attr('x', 26).attr('y', 10).attr('fill', '#EF4444').attr('font-size', '11').text('Step')
    legend.append('line').attr('x1', 0).attr('y1', 22).attr('x2', 20).attr('y2', 22).attr('stroke', '#10B981').attr('stroke-width', 2)
    legend.append('text').attr('x', 26).attr('y', 26).attr('fill', '#10B981').attr('font-size', '11').text('Slew')
    legend.append('line').attr('x1', 0).attr('y1', 38).attr('x2', 20).attr('y2', 38).attr('stroke', '#3B82F6').attr('stroke-width', 6).attr('opacity', 0.4)
    legend.append('text').attr('x', 26).attr('y', 42).attr('fill', '#60A5FA').attr('font-size', '11')
      .text(willStep ? 'Servo → step' : 'Servo → slew')

  }, [initialOffsetNs, slewRateNsPerSec, stepThresholdNs])

  return <svg ref={svgRef} className="w-full" style={{ height: 240 }} />
}
