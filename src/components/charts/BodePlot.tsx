import { useEffect, useRef } from 'react'
import * as d3 from 'd3'
import { bodePlotData, phaseMarginDeg, loopBandwidthHz } from '../../lib/pll'
import type { PLLParams } from '../../types/ptp'

interface Props {
  params: PLLParams
}

export function BodePlot({ params }: Props) {
  const gainRef = useRef<SVGSVGElement>(null)
  const phaseRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const data = bodePlotData(params, 300)
    const pm = phaseMarginDeg(params)
    const bw = loopBandwidthHz(params)

    const margin = { top: 10, right: 20, bottom: 35, left: 55 }
    const W = (gainRef.current?.clientWidth || 460)
    const H = 140

    function drawPlot(
      svgEl: SVGSVGElement,
      accessor: (d: (typeof data)[0]) => number,
      yLabel: string,
      lineColor: string,
      yDomain: [number, number],
      refLine?: { y: number; label: string; color: string },
    ) {
      const innerW = W - margin.left - margin.right
      const innerH = H - margin.top - margin.bottom

      const svg = d3.select(svgEl)
      svg.selectAll('*').remove()
      svg.attr('viewBox', `0 0 ${W} ${H}`)

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`)

      const xScale = d3.scaleLog().domain([data[0].freqHz, data[data.length - 1].freqHz]).range([0, innerW])
      const yScale = d3.scaleLinear().domain(yDomain).range([innerH, 0])

      g.append('g').call(d3.axisLeft(yScale).ticks(4))
        .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })
      g.append('g').attr('transform', `translate(0,${innerH})`)
        .call(d3.axisBottom(xScale).ticks(4, '.0e').tickFormat(d => `${Number(d).toExponential(0)} Hz`))
        .call(s => { s.select('.domain').attr('stroke', '#374151'); s.selectAll('text').attr('fill', '#6B7280').attr('font-size', '10') })

      // y-axis label
      g.append('text').attr('transform', 'rotate(-90)').attr('x', -innerH / 2).attr('y', -44)
        .attr('text-anchor', 'middle').attr('fill', '#6B7280').attr('font-size', '10').text(yLabel)

      if (refLine) {
        g.append('line')
          .attr('x1', 0).attr('y1', yScale(refLine.y)).attr('x2', innerW).attr('y2', yScale(refLine.y))
          .attr('stroke', refLine.color).attr('stroke-width', 1).attr('stroke-dasharray', '4,3')
        g.append('text').attr('x', innerW - 4).attr('y', yScale(refLine.y) - 4)
          .attr('text-anchor', 'end').attr('fill', refLine.color).attr('font-size', '10').text(refLine.label)
      }

      // Bandwidth vertical line
      if (bw > 0) {
        g.append('line')
          .attr('x1', xScale(bw)).attr('y1', 0).attr('x2', xScale(bw)).attr('y2', innerH)
          .attr('stroke', '#F59E0B').attr('stroke-width', 1).attr('stroke-dasharray', '3,2').attr('opacity', 0.7)
      }

      const line = d3.line<(typeof data)[0]>()
        .x(d => xScale(d.freqHz))
        .y(d => yScale(accessor(d)))
        .defined(d => isFinite(accessor(d)))

      g.append('path').datum(data).attr('d', line).attr('fill', 'none')
        .attr('stroke', lineColor).attr('stroke-width', 1.8)
    }

    if (gainRef.current) {
      drawPlot(gainRef.current, d => d.gainDb, 'Gain (dB)', '#3B82F6',
        [-60, 80], { y: 0, label: '0 dB', color: '#374151' })
    }
    if (phaseRef.current) {
      drawPlot(phaseRef.current, d => d.phaseDeg, 'Phase (°)', '#10B981',
        [-200, 0], { y: -180 + pm, label: `−${(180 - pm).toFixed(0)}°  (PM: ${pm.toFixed(1)}°)`, color: '#EF4444' })
    }
  }, [params])

  return (
    <div className="space-y-1">
      <svg ref={gainRef} className="w-full" style={{ height: 140 }} />
      <svg ref={phaseRef} className="w-full" style={{ height: 140 }} />
      <p className="text-xs text-gray-600 text-center">
        Bode plot — open-loop gain and phase. Vertical amber line = loop bandwidth.
        Red dashed = phase at gain crossover (phase margin shown).
      </p>
    </div>
  )
}
