import { useEffect, useRef } from 'react'
import * as d3 from 'd3'

interface DataPoint {
  t: number
  slew: number
  step: number
}

function generateData(initialOffset: number, slewRate: number, ticks: number, dt = 1): DataPoint[] {
  const data: DataPoint[] = []
  let slew = initialOffset
  let step = initialOffset

  for (let i = 0; i <= ticks; i++) {
    data.push({ t: i * dt, slew, step })
    // Step: jump on tick 1
    if (i === 0) {
      step = 0
    }
    // Slew: linear ramp
    const delta = slewRate * dt
    slew = slew > 0 ? Math.max(0, slew - delta) : Math.min(0, slew + delta)
  }
  return data
}

interface Props {
  initialOffsetNs?: number
  slewRateNsPerSec?: number
}

export function SlewVsStepChart({ initialOffsetNs = 50_000, slewRateNsPerSec = 500 }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current) return

    const ticks = 120
    const dt = 1
    const data = generateData(initialOffsetNs, slewRateNsPerSec, ticks, dt)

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
    const yScale = d3.scaleLinear()
      .domain([0, initialOffsetNs * 1.1])
      .range([innerH, 0])

    // Grid
    g.append('g')
      .attr('class', 'grid')
      .call(d3.axisLeft(yScale).tickSize(-innerW).tickFormat(() => ''))
      .call(sel => sel.select('.domain').remove())
      .call(sel => sel.selectAll('line').attr('stroke', '#1F2937').attr('stroke-dasharray', '3,3'))

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d => `${d}s`))
      .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '11') })

    g.append('g')
      .call(d3.axisLeft(yScale).ticks(5).tickFormat(d => `${Number(d) >= 1000 ? `${Number(d) / 1000}µs` : `${d}ns`}`))
      .call(sel => { sel.select('.domain').attr('stroke', '#374151'); sel.selectAll('text').attr('fill', '#6B7280').attr('font-size', '11') })

    // Labels
    g.append('text').attr('x', innerW / 2).attr('y', innerH + 34).attr('text-anchor', 'middle')
      .attr('fill', '#6B7280').attr('font-size', '11').text('Time (seconds after sync)')
    g.append('text').attr('transform', 'rotate(-90)').attr('x', -innerH / 2).attr('y', -56)
      .attr('text-anchor', 'middle').attr('fill', '#6B7280').attr('font-size', '11').text('Clock offset (ns)')

    const lineSlew = d3.line<DataPoint>().x(d => xScale(d.t)).y(d => yScale(d.slew)).curve(d3.curveMonotoneX)
    const lineStep = d3.line<DataPoint>().x(d => xScale(d.t)).y(d => yScale(d.step))

    // Shaded area between step and slew
    const area = d3.area<DataPoint>()
      .x(d => xScale(d.t))
      .y0(d => yScale(d.step))
      .y1(d => yScale(d.slew))
      .curve(d3.curveMonotoneX)

    g.append('path').datum(data).attr('d', area).attr('fill', '#8B5CF6').attr('opacity', 0.12)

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

  }, [initialOffsetNs, slewRateNsPerSec])

  return <svg ref={svgRef} className="w-full" style={{ height: 240 }} />
}
