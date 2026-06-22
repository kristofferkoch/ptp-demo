import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import type { SimSnapshot } from '../../types/ptp'

interface Props {
  snapshots: SimSnapshot[]
  showMeasured?: boolean
}

export function OffsetChart({ snapshots, showMeasured = true }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!svgRef.current || snapshots.length === 0) return

    const W = svgRef.current.clientWidth || 500
    const H = 200
    const margin = { top: 15, right: 20, bottom: 35, left: 70 }
    const innerW = W - margin.left - margin.right
    const innerH = H - margin.top - margin.bottom

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()
    svg.attr('viewBox', `0 0 ${W} ${H}`)

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

    const allOffsets = snapshots.flatMap(s => [s.trueOffsetNs, showMeasured ? s.measuredOffsetNs : s.trueOffsetNs])
    const maxAbs = Math.max(...allOffsets.map(Math.abs), 1)

    const xScale = d3.scaleLinear().domain([0, snapshots[snapshots.length - 1].elapsedSec]).range([0, innerW])
    const yScale = d3.scaleLinear().domain([-maxAbs * 1.1, maxAbs * 1.1]).range([innerH, 0])

    g.append('g').call(d3.axisLeft(yScale).ticks(5)
      .tickFormat(d => { const n = Number(d); return Math.abs(n) >= 1000 ? `${n / 1000}µs` : `${n}ns` }))
      .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })
    g.append('g').attr('transform', `translate(0,${innerH})`)
      .call(d3.axisBottom(xScale).ticks(6).tickFormat(d => `${d}s`))
      .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })

    // Zero line
    g.append('line')
      .attr('x1', 0).attr('y1', yScale(0)).attr('x2', innerW).attr('y2', yScale(0))
      .attr('stroke', '#374151').attr('stroke-dasharray', '4,2')

    // Step markers
    snapshots.filter(s => s.adjustmentType === 'step').forEach(s => {
      g.append('line')
        .attr('x1', xScale(s.elapsedSec)).attr('y1', 0)
        .attr('x2', xScale(s.elapsedSec)).attr('y2', innerH)
        .attr('stroke', '#EF4444').attr('stroke-width', 1).attr('stroke-dasharray', '2,2').attr('opacity', 0.5)
    })

    const trueLine = d3.line<SimSnapshot>()
      .x(s => xScale(s.elapsedSec)).y(s => yScale(s.trueOffsetNs))
    const measLine = d3.line<SimSnapshot>()
      .x(s => xScale(s.elapsedSec)).y(s => yScale(s.measuredOffsetNs))

    if (showMeasured) {
      g.append('path').datum(snapshots).attr('d', measLine).attr('fill', 'none')
        .attr('stroke', '#6B7280').attr('stroke-width', 1).attr('opacity', 0.5)
    }
    g.append('path').datum(snapshots).attr('d', trueLine).attr('fill', 'none')
      .attr('stroke', '#3B82F6').attr('stroke-width', 2)

    // Legend
    const leg = g.append('g').attr('transform', `translate(${innerW - 130}, 0)`)
    leg.append('line').attr('x1', 0).attr('y1', 6).attr('x2', 16).attr('y2', 6).attr('stroke', '#3B82F6').attr('stroke-width', 2)
    leg.append('text').attr('x', 20).attr('y', 10).attr('fill', '#3B82F6').attr('font-size', '10').text('True offset')
    if (showMeasured) {
      leg.append('line').attr('x1', 0).attr('y1', 20).attr('x2', 16).attr('y2', 20).attr('stroke', '#6B7280').attr('stroke-width', 1)
      leg.append('text').attr('x', 20).attr('y', 24).attr('fill', '#6B7280').attr('font-size', '10').text('Measured')
    }

  }, [snapshots, showMeasured])

  return <svg ref={svgRef} className="w-full" style={{ height: 200 }} />
}
