import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import type { SimSnapshot } from '../../types/ptp'

interface Props {
  snapshots: SimSnapshot[]
  syncIntervalSec?: number
}

/**
 * Frequency-offset chart (ppb).
 *
 * A slew correction adjusts the oscillator frequency; the applied frequency
 * offset is `correctionNs / syncIntervalSec` (ns per second = parts per
 * billion). Step corrections are instantaneous phase jumps, not frequency
 * changes, so they are plotted as zero. The trace shows the servo disciplining
 * the local oscillator down to ~0 ppb as it locks in.
 */
export function FrequencyChart({ snapshots, syncIntervalSec = 1 }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current || snapshots.length === 0) return

    const W = svgRef.current.clientWidth || 500
    const H = 200
    const margin = { top: 15, right: 20, bottom: 35, left: 70 }
    const innerW = W - margin.left - margin.right
    const innerH = H - margin.top - margin.bottom

    const ppb = (s: SimSnapshot) =>
      s.adjustmentType === 'step' ? 0 : s.correctionNs / syncIntervalSec
    const points = snapshots.map(s => ({ elapsedSec: s.elapsedSec, ppb: ppb(s) }))

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()
    svg.attr('viewBox', `0 0 ${W} ${H}`)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    const maxAbs = Math.max(...points.map(p => Math.abs(p.ppb)), 1)

    const xScale = d3.scaleLinear().domain([0, snapshots[snapshots.length - 1].elapsedSec]).range([0, innerW])
    const yScale = d3.scaleLinear().domain([-maxAbs * 1.1, maxAbs * 1.1]).range([innerH, 0])

    g.append('g').call(d3.axisLeft(yScale).ticks(5)
      .tickFormat(d => `${Number(d).toFixed(0)}`))
      .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })
    g.append('g').attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d => `${d}s`))
      .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })

    // Zero line
    g.append('line')
      .attr('x1', 0).attr('y1', yScale(0)).attr('x2', innerW).attr('y2', yScale(0))
      .attr('stroke', '#374151').attr('stroke-dasharray', '4,2')

    const line = d3.line<{ elapsedSec: number; ppb: number }>()
      .x(p => xScale(p.elapsedSec)).y(p => yScale(p.ppb))

    g.append('path').datum(points).attr('d', line).attr('fill', 'none')
      .attr('stroke', '#A855F7').attr('stroke-width', 2)

    // Y-axis label
    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerH / 2).attr('y', -margin.left + 14)
      .attr('text-anchor', 'middle').attr('fill', '#6B7280').attr('font-size', '10')
      .text('Freq offset (ppb)')

  }, [snapshots, syncIntervalSec])

  return <svg ref={svgRef} className="w-full" style={{ height: 200 }} />
}
