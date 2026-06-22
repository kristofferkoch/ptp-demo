import { useEffect } from 'react'
import { useAnimation } from '../../hooks/useAnimation'

/**
 * Four-lane PTP message-exchange diagram.
 *
 * Lanes (left→right): Master software, Master MAC/PHY, Slave MAC/PHY, Slave
 * software. The "wire" is the gap between the two MAC/PHY lanes — that is where
 * the hardware latches timestamps. The point of the diagram is to show *why*
 * two-step mode exists: the transmit hardware can only report the precise
 * egress timestamp (t₁) *after* the frame is already on the wire, so it hands
 * that value back up to software, which then sends it in a separate Follow_Up.
 * One-step hardware instead writes t₁ into the frame on the fly.
 */

const BLUE = '#3B82F6'
const INDIGO = '#6366F1'
const GREEN = '#10B981'
const AMBER = '#F59E0B'

type LaneKey = 'mSW' | 'mHW' | 'sHW' | 'sSW'

interface Capture {
  lane: LaneKey
  ts: string
  side: 'left' | 'right'
}

interface Step {
  id: string
  from: LaneKey
  to: LaneKey
  color: string
  label: string
  caption: string
  dashed?: boolean
  captures?: Capture[]
}

const TWO_STEP: Step[] = [
  { id: 'sync-down', from: 'mSW', to: 'mHW', color: BLUE, label: 'Sync',
    caption: 'Master software hands the Sync frame down to its Ethernet MAC.' },
  { id: 'sync-wire', from: 'mHW', to: 'sHW', color: BLUE, label: 'Sync',
    caption: 'As Sync hits the wire, the master MAC latches the egress time t₁; the slave MAC latches arrival time t₂.',
    captures: [{ lane: 'mHW', ts: 't₁', side: 'left' }, { lane: 'sHW', ts: 't₂', side: 'right' }] },
  { id: 'sync-up', from: 'sHW', to: 'sSW', color: BLUE, label: 'Sync',
    caption: 'The slave MAC passes Sync up to software — in two-step mode it carries no t₁ yet.' },
  { id: 't1-report', from: 'mHW', to: 'mSW', color: INDIGO, dashed: true, label: 't₁',
    caption: 'The master MAC reports the captured egress timestamp t₁ back up to software. This hardware→software hand-back is the whole reason two-step mode exists.' },
  { id: 'followup', from: 'mSW', to: 'sSW', color: INDIGO, label: 'Follow_Up (t₁)',
    caption: 'Software now sends the precise t₁ to the slave in a separate Follow_Up message.' },
  { id: 'dreq-down', from: 'sSW', to: 'sHW', color: GREEN, label: 'Delay_Req',
    caption: 'Slave software sends a Delay_Req to measure the reverse path.' },
  { id: 'dreq-wire', from: 'sHW', to: 'mHW', color: GREEN, label: 'Delay_Req',
    caption: 'The slave MAC latches egress t₃; the master MAC latches arrival t₄.',
    captures: [{ lane: 'sHW', ts: 't₃', side: 'right' }, { lane: 'mHW', ts: 't₄', side: 'left' }] },
  { id: 't3-report', from: 'sHW', to: 'sSW', color: GREEN, dashed: true, label: 't₃',
    caption: 'The slave MAC reports its egress t₃ up to software.' },
  { id: 'dresp', from: 'mSW', to: 'sSW', color: AMBER, label: 'Delay_Resp (t₄)',
    caption: 'The master returns t₄ in a Delay_Resp. The slave now holds t₁, t₂, t₃, t₄.' },
]

const ONE_STEP: Step[] = [
  { id: 'sync-down', from: 'mSW', to: 'mHW', color: BLUE, label: 'Sync',
    caption: 'Master software hands the Sync frame to its MAC.' },
  { id: 'sync-wire', from: 'mHW', to: 'sHW', color: BLUE, label: 'Sync (t₁ in frame)',
    caption: 'The MAC writes the egress timestamp t₁ directly into the Sync frame on the fly — no separate message needed. The slave MAC latches arrival t₂.',
    captures: [{ lane: 'mHW', ts: 't₁', side: 'left' }, { lane: 'sHW', ts: 't₂', side: 'right' }] },
  { id: 'sync-up', from: 'sHW', to: 'sSW', color: BLUE, label: 'Sync',
    caption: 'The slave receives the Sync with t₁ already embedded inside it.' },
  { id: 'dreq-down', from: 'sSW', to: 'sHW', color: GREEN, label: 'Delay_Req',
    caption: 'Slave software sends a Delay_Req.' },
  { id: 'dreq-wire', from: 'sHW', to: 'mHW', color: GREEN, label: 'Delay_Req',
    caption: 'The slave MAC latches egress t₃; the master MAC latches arrival t₄.',
    captures: [{ lane: 'sHW', ts: 't₃', side: 'right' }, { lane: 'mHW', ts: 't₄', side: 'left' }] },
  { id: 'dresp', from: 'mSW', to: 'sSW', color: AMBER, label: 'Delay_Resp (t₄)',
    caption: 'The master returns t₄. The slave now holds all four timestamps.' },
]

const FINAL_CAPTION = 'With t₁–t₄ the slave computes its offset from the master and the mean path delay.'

const X: Record<LaneKey, number> = { mSW: 80, mHW: 215, sHW: 395, sSW: 530 }
const W = 610
const TOP = 56
const ROW = 33

const LANE_HEADERS: { key: LaneKey; node: string; sub: string; color: string }[] = [
  { key: 'mSW', node: 'Master', sub: 'software', color: AMBER },
  { key: 'mHW', node: 'Master', sub: 'MAC / PHY', color: AMBER },
  { key: 'sHW', node: 'Slave', sub: 'MAC / PHY', color: GREEN },
  { key: 'sSW', node: 'Slave', sub: 'software', color: GREEN },
]

interface Props {
  twoStep?: boolean
}

export function SequenceDiagram({ twoStep = true }: Props) {
  const steps = twoStep ? TWO_STEP : ONE_STEP
  const totalFrames = steps.length + 1 // last frame reveals the formula
  const anim = useAnimation({ totalFrames, fps: 1.2 })

  // Auto-reset + replay whenever the mode changes (and on mount).
  useEffect(() => {
    anim.reset()
    anim.play()
  }, [twoStep]) // eslint-disable-line react-hooks/exhaustive-deps

  const linesBottom = TOP + steps.length * ROW + 14
  const showFormula = anim.frame >= steps.length
  const H = TOP + steps.length * ROW + 72

  const caption = showFormula
    ? FINAL_CAPTION
    : steps[Math.min(anim.frame, steps.length - 1)].caption

  const rowY = (i: number) => TOP + ROW * (i + 0.6)

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex gap-2 items-center">
        <button
          onClick={anim.state === 'playing' ? anim.pause : anim.play}
          className="px-3 py-1 bg-ptp-blue/20 text-ptp-blue rounded-lg text-sm hover:bg-ptp-blue/30 transition-colors w-20"
        >
          {anim.state === 'playing' ? '⏸ Pause' : '▶ Play'}
        </button>
        <button
          onClick={anim.reset}
          className="px-3 py-1 bg-gray-800 text-gray-400 rounded-lg text-sm hover:bg-gray-700 transition-colors"
        >
          ↺ Reset
        </button>
        <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-ptp-blue rounded-full transition-all duration-200"
            style={{ width: `${anim.progress * 100}%` }}
          />
        </div>
      </div>

      {/* SVG diagram */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-2xl mx-auto"
        role="img"
        aria-label="PTP message exchange sequence diagram with hardware MAC/PHY lanes"
      >
        {/* Wire band between the two MAC/PHY lanes */}
        <rect x={X.mHW} y={TOP} width={X.sHW - X.mHW} height={linesBottom - TOP}
          fill="#1F2937" opacity="0.35" />
        <text x={(X.mHW + X.sHW) / 2} y={48} textAnchor="middle" fill="#6B7280"
          fontSize="10" fontStyle="italic">↔ physical link (wire)</text>

        {/* Lane headers + timelines */}
        {LANE_HEADERS.map(h => (
          <g key={h.key}>
            <text x={X[h.key]} y={18} textAnchor="middle" fill={h.color} fontSize="12" fontWeight="600">{h.node}</text>
            <text x={X[h.key]} y={31} textAnchor="middle" fill="#9CA3AF" fontSize="9.5">{h.sub}</text>
            <line x1={X[h.key]} y1={TOP} x2={X[h.key]} y2={linesBottom}
              stroke={h.sub.includes('MAC') ? '#4B5563' : '#374151'}
              strokeWidth={h.sub.includes('MAC') ? 2 : 1.5} />
          </g>
        ))}

        {/* Steps */}
        {steps.map((step, i) => {
          if (i > anim.frame) return null
          const x1 = X[step.from]
          const x2 = X[step.to]
          const y = rowY(i)
          const dir = x2 > x1 ? 1 : -1
          const midX = (x1 + x2) / 2

          // Within-frame draw progress for the newest arrow
          const drawT = i === anim.frame ? Math.min(1, (anim.frame - i + 1)) : 1
          const curX2 = x1 + (x2 - x1) * drawT

          return (
            <g key={step.id}>
              <line x1={x1} y1={y} x2={curX2} y2={y} stroke={step.color} strokeWidth="2"
                strokeDasharray={step.dashed ? '5,3' : undefined} />
              {drawT >= 0.99 && (
                <polygon
                  points={`${x2},${y} ${x2 - dir * 9},${y - 4.5} ${x2 - dir * 9},${y + 4.5}`}
                  fill={step.color}
                />
              )}
              {drawT >= 0.4 && (
                <text x={midX} y={y - 6} textAnchor="middle" fill={step.color}
                  fontSize="11" fontWeight="500">{step.label}</text>
              )}
              {drawT >= 0.99 && step.captures?.map(c => {
                const cx = X[c.lane]
                const lx = c.side === 'left' ? cx - 7 : cx + 7
                return (
                  <g key={c.ts}>
                    <circle cx={cx} cy={y} r="3.5" fill={step.color} stroke="#0B0F19" strokeWidth="1" />
                    <text x={lx} y={y + 4} textAnchor={c.side === 'left' ? 'end' : 'start'}
                      fill="#E5E7EB" fontSize="11" fontFamily="monospace" fontWeight="600">{c.ts}</text>
                  </g>
                )
              })}
            </g>
          )
        })}

        {/* Formula (final frame) */}
        {showFormula && (
          <g>
            <rect x={(W - 330) / 2} y={linesBottom + 8} width="330" height="44" rx="6" fill="#111827" stroke="#374151" />
            <text x={W / 2} y={linesBottom + 26} textAnchor="middle" fill="#9CA3AF" fontSize="11" fontFamily="monospace">
              OFM = ((t₂−t₁) − (t₄−t₃)) / 2
            </text>
            <text x={W / 2} y={linesBottom + 42} textAnchor="middle" fill="#6B7280" fontSize="10" fontFamily="monospace">
              MPD = ((t₂−t₁) + (t₄−t₃)) / 2
            </text>
          </g>
        )}
      </svg>

      {/* Narration caption */}
      <div className="min-h-[3.5rem] bg-gray-950/60 border border-gray-800 rounded-lg px-4 py-2.5 flex items-center">
        <p className="text-xs text-gray-300 leading-relaxed">
          <span className="text-gray-600 font-mono mr-2">
            {showFormula ? `${steps.length}/${steps.length}` : `${Math.min(anim.frame + 1, steps.length)}/${steps.length}`}
          </span>
          {caption}
        </p>
      </div>

      <p className="text-xs text-gray-500 text-center">
        {twoStep
          ? 'Two-step: the MAC latches t₁ and hands it back to software, which sends it in Follow_Up.'
          : 'One-step: the MAC writes t₁ into the Sync frame as it leaves — no Follow_Up needed.'}
      </p>
    </div>
  )
}
